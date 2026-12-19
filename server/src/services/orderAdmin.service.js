import * as dashboard from '../repositories/dashboard.repository.js';
import { pool } from '../db/connection.js';
import { customAlphabet } from 'nanoid';
import orderRepo from '../repositories/order.repository.js';
import orderDetailRepo from '../repositories/orderDetail.repository.js';
import { findReview, getReviewSummaries, getReviewStats } from '../repositories/orderReview.repository.js';
import paymentRepo from '../repositories/payment.repository.js';
import aiLogRepo from '../repositories/aiLog.repository.js';
import userRepo from '../repositories/user.repository.js';
import { predictServicePrice } from './aePricing.service.js';
import { calculateHouseCleaningSop, cleaningRequiresSurvey, isCleaningService } from './sopPricing.service.js';
import { generateDynamicQRIS } from '../adapters/midtrans.adapter.js';
import { BASECAMP_SAMARINDA, SAMARINDA_CENTER } from '../utils/geo.js';
import { ConflictError, InvariantError, NotFoundError } from '../exceptions/index.js';

const generateNanoId = customAlphabet('1234567890abcdefghijklmnopqrstuvwxyz', 12);

const needsCleaningQuote = (order, details) => cleaningRequiresSurvey({
  ...order, service_details: details?.actual || details?.initial || order.dynamic_payload,
}) || (isCleaningService(order.service_type) && order.status === 'AWAITING_FINAL_PRICE' && !order.mitra_predicted_price);

const activeStatuses = ['CONFIRMED', 'PAYMENT_CONFIRMED', 'MITRA_ASSIGNED', 'IN_PROGRESS'];
const refundStatuses = ['REFUND_REQUESTED', 'REFUNDED'];

export const listAdminOrders = async ({ status, ...filters } = {}) => {
  if (status === 'ACTIVE') status = activeStatuses;
  if (status === 'REFUND') status = refundStatuses;
  const orders = await orderRepo.listOrders({ ...filters, status });
  const completedIds = orders.filter((o) => o.status === 'COMPLETED').map((o) => o.id);
  const reviews = await getReviewSummaries(completedIds);
  return orders.map((order) => ({ ...order, review: reviews.get(order.id) ?? null }));
};

export const getAdminOrderDetail = async (orderId) => {
  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }

  const [details, payment, aiLogs, review] = await Promise.all([
    orderDetailRepo.findDetailsByOrderId({ orderId: order.id, serviceType: order.service_type }),
    paymentRepo.findLatestByOrderId(order.id),
    aiLogRepo.listAiLogsByOrderId(order.id),
    order.status === 'COMPLETED' ? findReview(order.id) : null,
  ]);

  return {
    ...order,
    requires_survey: needsCleaningQuote(order, details),
    total_payable: (Number(order.final_price) || 0) + (Number(order.items_reimbursement_amount) || 0),
    details,
    payment,
    ai_logs: aiLogs,
    review,
  };
};

// Lock in a stable order so concurrent admins cannot reserve the same worker.
async function reserveTeam(client, ids, orderId = null) {
  if (new Set(ids).size !== ids.length) throw new InvariantError('Pilih mitra yang berbeda.');
  if (client) {
    const users = await client.query(
      "SELECT id FROM users WHERE id=ANY($1::uuid[]) AND role='MITRA' AND is_active AND is_available ORDER BY id FOR UPDATE", [ids]);
    if (users.rowCount !== ids.length) throw new ConflictError('Ada mitra yang tidak tersedia.');
    const busy = await client.query(
      'SELECT 1 FROM busy_mitra WHERE mitra_id=ANY($1::uuid[]) AND order_id IS DISTINCT FROM $2 LIMIT 1', [ids, orderId]);
    if (busy.rowCount) throw new ConflictError('Mitra sedang bertugas. Pilih mitra lain.');
  } else {
    for (const id of ids) {
      const user = await userRepo.findById(id);
      if (!user?.is_active || user.role !== 'MITRA' || !user.is_available) throw new ConflictError('Mitra tidak tersedia.');
      const active = await orderRepo.listOrders({ mitraId: id, scope: 'active' });
      if (active.some(o => o.id !== orderId && !(o.status === 'AWAITING_PAYMENT' && o.payment_method !== 'COD')))
        throw new ConflictError('Mitra sedang bertugas. Pilih mitra lain.');
    }
  }
}

export const assignMitraByAdmin = async ({ orderId, mitraId, memberIds = [], expectedStatus, cleaningPlan }) => {
  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }

  const assignableStatuses = ['PENDING_REVIEW', 'CONFIRMED', 'MITRA_ASSIGNED'];
  if (!assignableStatuses.includes(order.status)) {
    throw new ConflictError(`Tidak dapat menugaskan mitra pada status ${order.status}.`);
  }
  if (expectedStatus && order.status !== expectedStatus) {
    throw new ConflictError(`Status pesanan sudah berubah menjadi ${order.status}.`);
  }

  const mitra = await userRepo.findById(mitraId);
  if (!mitra || mitra.role !== 'MITRA' || !mitra.is_active) {
    throw new InvariantError('Mitra tidak ditemukan atau akun sedang tidak aktif.');
  }
  if (!mitra.is_available) {
    throw new ConflictError(`Mitra ${mitra.name} sedang berstatus Libur (tidak siap kerja).`);
  }

  const details = order.dynamic_payload || {};
  const size = ['cleaning_rumah', 'bersih_rumah'].includes(order.service_type)
    ? Number(cleaningPlan?.worker_count ?? details.worker_count ?? 2)
    : order.service_type === 'cleaning_tandon' || (details.vehicle_type === 'mobil' && details.needs_helper) ? 2 : 1;
  if (memberIds.length + 1 !== size) throw new InvariantError('Jumlah mitra harus sesuai kebutuhan petugas.');

  const fields = {
    mitra_id: mitra.id, assigned_mitra_name: mitra.name, assigned_mitra_phone: mitra.phone,
    status: 'MITRA_ASSIGNED',
  };
  if (cleaningPlan) {
    if (!['cleaning_rumah', 'bersih_rumah'].includes(order.service_type) || order.payment_status !== 'UNPAID') {
      throw new InvariantError('Penjadwalan hanya tersedia untuk bersih rumah yang belum dibayar.');
    }
    fields.dynamic_payload = { ...order.dynamic_payload, ...cleaningPlan };
    fields.final_price = calculateHouseCleaningSop({
      ...fields.dynamic_payload, distance_km: order.distance_km,
    }).recommended_price;
    fields.price_override_reason = 'Penyesuaian jumlah petugas dan durasi oleh admin.';
  }
  return orderRepo.withTransaction(async (client) => {
    await reserveTeam(client, [mitra.id, ...memberIds], order.id);
    if (!client) fields.member_ids = memberIds;
    const updated = await orderRepo.atomicUpdateOrder({
      id: order.id, expectedStatus: order.status, updateFields: fields,
    }, client);
    if (!updated) throw new ConflictError('Status pesanan berubah. Periksa kembali penugasan.');
    if (client) {
      await client.query('DELETE FROM order_members WHERE order_id=$1', [order.id]);
      await client.query('INSERT INTO order_members(order_id, mitra_id) SELECT $1, unnest($2::uuid[])', [order.id, memberIds]);
    }
    if (cleaningPlan) {
      await orderDetailRepo.upsertDetail({
        orderId, serviceType: order.service_type, phase: 'actual', details: fields.dynamic_payload,
      }, client);
      await paymentRepo.expireUnpaidPayments(orderId, client);
      await paymentRepo.createPayment({ orderId, method: order.payment_method, amount: fields.final_price }, client);
    }
    return updated;
  });
};

export const finalizePriceByAdmin = async ({
  orderId,
  adminId,
  expectedStatus = 'AWAITING_FINAL_PRICE',
  expectedMitraPrice,
  decision,
  finalPrice,
  priceOverrideReason,
}) => {
  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }
  if (order.status !== 'AWAITING_FINAL_PRICE' || order.status !== expectedStatus) {
    throw new ConflictError(`Pesanan tidak sedang menunggu finalisasi harga (saat ini: ${order.status}).`);
  }

  const mitraPrice = Number(order.mitra_predicted_price);
  const isCleaning = isCleaningService(order.service_type);
  if (order.dynamic_payload?.needs_helper && decision !== 'override') {
    throw new InvariantError('Masukkan total jasa termasuk biaya helper.');
  }
  if (isCleaning && decision !== 'override') {
    const details = await orderDetailRepo.findDetailsByOrderId({ orderId: order.id, serviceType: order.service_type });
    if (needsCleaningQuote(order, details) || mitraPrice <= 0) {
      throw new InvariantError('Isi harga manual sesuai hasil survei sebelum menerbitkan tagihan.');
    }
  }
  if (expectedMitraPrice !== undefined && Number(expectedMitraPrice) !== mitraPrice) {
    throw new ConflictError('Nominal dari mitra telah berubah. Muat ulang halaman sebelum menyetujui.');
  }

  let resolvedFinalPrice = mitraPrice;
  let resolvedReason = isCleaning ? 'Admin menyetujui hasil hitung mitra' : 'Disetujui admin sesuai prediksi ulang mitra';

  if (decision === 'override') {
    const manualNum = Math.round(Number(finalPrice));
    if (!Number.isFinite(manualNum) || manualNum <= 0 || manualNum > 100000000) {
      throw new InvariantError('Harga final manual harus berupa angka positif yang valid.');
    }
    if (!priceOverrideReason || String(priceOverrideReason).trim().length < 3) {
      throw new InvariantError('Alasan koreksi harga manual wajib diisi minimal 3 karakter.');
    }
    resolvedFinalPrice = manualNum;
    resolvedReason = String(priceOverrideReason).trim();
  }

  const reimbursement = Number(order.items_reimbursement_amount) || 0;
  const totalPayable = resolvedFinalPrice + reimbursement;
  const latestPayment = await paymentRepo.findLatestByOrderId(order.id);
  const activeMethod = latestPayment?.method || order.payment_method || 'COD';

  let qrisData = null;
  if (activeMethod === 'QRIS_DIGITAL') {
    qrisData = await generateDynamicQRIS({ ...order, final_price: totalPayable });
  }

  return orderRepo.withTransaction(async (client) => {
    const updatedOrder = await orderRepo.atomicUpdateOrder(
      {
        id: order.id,
        expectedStatus: 'AWAITING_FINAL_PRICE',
        updateFields: {
          final_price: resolvedFinalPrice,
          price_override_reason: resolvedReason,
          approved_by: adminId,
          status: 'AWAITING_PAYMENT',
          qris_qr_url: qrisData?.qris_qr_url || null,
          payment_expiry_at: qrisData?.payment_expiry_at || null,
          payment_transaction_id: qrisData?.transaction_id || null,
        },
      },
      client
    );

    if (!updatedOrder) {
      throw new ConflictError('Status pesanan sudah berubah sebelum finalisasi tersimpan.');
    }

    await paymentRepo.expireUnpaidPayments(order.id, client);
    const payment = await paymentRepo.createPayment(
      {
        orderId: order.id,
        method: activeMethod,
        status: 'UNPAID',
        amount: totalPayable,
        qrisQrUrl: qrisData?.qris_qr_url || null,
        midtransTransactionId: qrisData?.transaction_id || null,
        expiresAt: qrisData?.payment_expiry_at || null,
      },
      client
    );

    return { order: updatedOrder, payment };
  });
};

export const cancelOrderByAdmin = async ({ orderId, expectedStatus, reason }) => {
  const order = await orderRepo.findOrderById(orderId);
  if (!order) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }
  const nonCancellable = ['COMPLETED', 'CANCELLED_BY_USER', 'CANCELLED_BY_ADMIN', 'REFUNDED'];
  if (nonCancellable.includes(order.status)) {
    throw new ConflictError(`Pesanan berstatus ${order.status} tidak dapat dibatalkan.`);
  }
  if (expectedStatus && order.status !== expectedStatus) {
    throw new ConflictError(`Status pesanan sudah berubah menjadi ${order.status}.`);
  }

  const updated = await orderRepo.atomicUpdateOrder({
    id: order.id,
    expectedStatus: order.status,
    updateFields: {
      status: 'CANCELLED_BY_ADMIN',
      admin_notes: String(reason || '').trim(),
    },
  });
  if (!updated) {
    throw new ConflictError('Gagal membatalkan pesanan karena status telah berubah.');
  }
  return updated;
};

export const createManualOrder = async ({ adminId, payload }) => {
  const {
    service_type,
    customer_name,
    customer_phone,
    pickup_address,
    dropoff_address,
    pickup_district = 'Samarinda Kota',
    dropoff_district = 'Samarinda Kota',
    distance_km = 0,
    payment_method = 'COD',
    service_details = {},
    custom_service_notes = null,
    custom_final_price,
    mitra_id = null,
  } = payload;

  if (mitra_id && (service_type === 'cleaning_tandon' || service_details.needs_helper ||
      (service_type === 'cleaning_rumah' && service_details.worker_count > 1))) {
    throw new InvariantError('Buat pesanan dahulu, lalu tugaskan seluruh tim.');
  }
  let assignedMitra = null;
  if (mitra_id) {
    const mitra = await userRepo.findById(mitra_id);
    if (!mitra || mitra.role !== 'MITRA' || !mitra.is_active) {
      throw new InvariantError('Mitra yang dipilih tidak valid atau tidak aktif.');
    }
    assignedMitra = mitra;
  }

  const serviceRecord = await orderRepo.findServiceByCode(service_type);
  const prediction = await predictServicePrice({
    service_type,
    distance_km,
    pickup_district,
    dropoff_district,
    service_details,
    custom_price: custom_final_price || 0,
    stage: 'initial',
  });

  const finalPrice = custom_final_price !== undefined && custom_final_price !== null
    ? Math.max(0, Math.round(Number(custom_final_price)))
    : prediction.recommended_price ?? 0;

  const nanoId = `ds_${generateNanoId()}`;
  const method = payment_method === 'QRIS_DIGITAL' ? 'QRIS_DIGITAL' : 'COD';
  const initialStatus = assignedMitra ? 'MITRA_ASSIGNED' : 'CONFIRMED';

  const result = await orderRepo.withTransaction(async (client) => {
    if (assignedMitra) await reserveTeam(client, [assignedMitra.id]);
    const order = await orderRepo.insertOrder(
      {
        nano_id: nanoId,
        service_type,
        service_id: serviceRecord?.id || null,
        mitra_id: assignedMitra?.id || null,
        approved_by: adminId,
        customer_name: customer_name.trim(),
        customer_phone: customer_phone.trim(),
        pickup_address: pickup_address || BASECAMP_SAMARINDA.address,
        dropoff_address: dropoff_address.trim(),
        pickup_district,
        dropoff_district,
        pickup_lat: BASECAMP_SAMARINDA.lat,
        pickup_lng: BASECAMP_SAMARINDA.lng,
        dropoff_lat: SAMARINDA_CENTER.lat,
        dropoff_lng: SAMARINDA_CENTER.lng,
        distance_km: Number(distance_km) || 0,
        dynamic_payload: prediction.helper_fee ? { ...service_details, included_helper_fee: prediction.helper_fee } : service_details,
        initial_estimated_price: prediction.recommended_price || finalPrice,
        final_price: finalPrice,
        custom_service_notes: custom_service_notes || null,
        payment_method: method,
        payment_status: 'UNPAID',
        status: initialStatus,
        assigned_mitra_name: assignedMitra?.name || null,
        assigned_mitra_phone: assignedMitra?.phone || null,
      },
      client
    );

    await orderDetailRepo.upsertDetail(
      { orderId: order.id, serviceType: service_type, phase: 'initial', details: service_details },
      client
    );

    const payment = prediction.requires_survey ? null : await paymentRepo.createPayment(
      { orderId: order.id, method, status: 'UNPAID', amount: finalPrice },
      client
    );

    return { order, payment };
  });

  return {
    ...result.order,
    payment: result.payment,
    tracking_url: `/track/${result.order.nano_id}`,
  };
};

export const getAdminStats = async () => {
  if (pool) return dashboard.operationalStats();
  const all = await orderRepo.listOrders({ limit: Infinity });
  return {
    total: all.length,
    pending_review: all.filter((o) => o.status === 'PENDING_REVIEW').length,
    awaiting_final_price: all.filter((o) => o.status === 'AWAITING_FINAL_PRICE').length,
    awaiting_payment: all.filter((o) => o.status === 'AWAITING_PAYMENT').length,
    active: all.filter((o) => activeStatuses.includes(o.status)).length,
    refund: all.filter((o) => refundStatuses.includes(o.status)).length,
    completed: all.filter((o) => o.status === 'COMPLETED').length,
    refund_requested: all.filter((o) => o.status === 'REFUND_REQUESTED').length,
    revenue_idr: all
      .filter((o) => o.payment_status === 'PAID')
      .reduce((acc, o) => acc + (Number(o.final_price) || 0), 0),
  };
};

export const getAdminAnalytics = async (filters = {}) => {
  if (pool) return dashboard.analytics(filters);
  const orders = await orderRepo.listOrders({ limit: Infinity });
  const { from, to, service, method } = filters;
  const ids = new Set();
  const trend = new Map();
  const districts = new Map();
  const services = new Map();
  const payments = new Map();
  const count = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  const groups = (map, field) => Array.from(map, ([key, count]) => ({ [field]: key, count }))
    .sort((a, b) => b.count - a.count);
  const metrics = { total_orders: 0, completed: 0, paid_count: 0, revenue: 0, comparable: 0, adjusted: 0 };
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
    hourCycle: 'h23',
  });
  let difference = 0;
  for (const order of orders) {
    const category = order.service_type === 'bersih_rumah' ? 'cleaning_rumah' : order.service_type;
    if ((service && category !== service) || (method && order.payment_method !== method)) continue;
    const stamp = clock.format(new Date(order.created_at));
    const date = stamp.slice(0, 10);
    if ((from && date < from) || (to && date > to)) continue;

    ids.add(order.id);
    metrics.total_orders++;
    count(districts, order.dropoff_district || 'Belum tercatat');
    count(services, category);
    const point = trend.get(stamp) || { stamp, count: 0, revenue: 0 };
    point.count++;
    trend.set(stamp, point);
    const fee = Number(order.final_price) || 0;
    if (order.payment_status === 'PAID' &&
        !['REFUNDED', 'CANCELLED_BY_ADMIN', 'CANCELLED_BY_USER'].includes(order.status)) {
      count(payments, order.payment_method);
      metrics.paid_count++;
      metrics.revenue += fee;
      point.revenue += fee;
    }
    if (order.status !== 'COMPLETED') continue;
    metrics.completed++;
    const initial = Number(order.initial_estimated_price);
    if (!(initial > 0)) continue;
    metrics.comparable++;
    if (order.final_price != null && fee !== initial) {
      metrics.adjusted++;
      difference += Math.abs(fee - initial);
    }
  }

  return dashboard.formatAnalytics({
    metrics: {
      ...metrics,
      reviews: await getReviewStats(ids),
      difference: metrics.adjusted ? Math.round(difference / metrics.adjusted) : null,
    },
    trend: Array.from(trend.values()).sort((a, b) => a.stamp.localeCompare(b.stamp)),
    by_district: groups(districts, 'district'),
    by_service: groups(services, 'service_type'),
    payments: groups(payments, 'method'),
  });
};

export default {
  listAdminOrders,
  getAdminOrderDetail,
  assignMitraByAdmin,
  finalizePriceByAdmin,
  cancelOrderByAdmin,
  createManualOrder,
  getAdminStats,
  getAdminAnalytics,
  listReviews: dashboard.reviews,
};
