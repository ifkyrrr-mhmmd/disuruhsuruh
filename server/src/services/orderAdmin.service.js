import * as dashboard from '../repositories/dashboard.repository.js';
import { pool } from '../db/connection.js';
import { customAlphabet } from 'nanoid';
import orderV2Repo from '../repositories/orderV2.repository.js';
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
  const orders = await orderV2Repo.listOrdersV2({ ...filters, status });
  const completedIds = orders.filter((o) => o.status === 'COMPLETED').map((o) => o.id);
  const reviews = await getReviewSummaries(completedIds);
  return orders.map((order) => ({ ...order, review: reviews.get(order.id) ?? null }));
};

export const getAdminOrderDetail = async (orderId) => {
  const order = await orderV2Repo.findOrderById(orderId);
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

export const assignMitraByAdmin = async ({ orderId, mitraId, expectedStatus, cleaningPlan }) => {
  const order = await orderV2Repo.findOrderById(orderId);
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
  return orderV2Repo.withTransaction(async (client) => {
    const updated = await orderV2Repo.atomicUpdateOrder({
      id: order.id, expectedStatus: order.status, updateFields: fields,
    }, client);
    if (!updated) throw new ConflictError('Status pesanan berubah. Periksa kembali penugasan.');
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
  const order = await orderV2Repo.findOrderById(orderId);
  if (!order) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }
  if (order.status !== 'AWAITING_FINAL_PRICE' || order.status !== expectedStatus) {
    throw new ConflictError(`Pesanan tidak sedang menunggu finalisasi harga (saat ini: ${order.status}).`);
  }

  const mitraPrice = Number(order.mitra_predicted_price);
  const isCleaning = isCleaningService(order.service_type);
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

  return orderV2Repo.withTransaction(async (client) => {
    const updatedOrder = await orderV2Repo.atomicUpdateOrder(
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
  const order = await orderV2Repo.findOrderById(orderId);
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

  const updated = await orderV2Repo.atomicUpdateOrder({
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

export const createManualOrderV2 = async ({ adminId, payload }) => {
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

  let assignedMitra = null;
  if (mitra_id) {
    const mitra = await userRepo.findById(mitra_id);
    if (!mitra || mitra.role !== 'MITRA' || !mitra.is_active) {
      throw new InvariantError('Mitra yang dipilih tidak valid atau tidak aktif.');
    }
    assignedMitra = mitra;
  }

  const serviceRecord = await orderV2Repo.findServiceByCode(service_type);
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

  const result = await orderV2Repo.withTransaction(async (client) => {
    const order = await orderV2Repo.insertOrderV2(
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
        dynamic_payload: service_details,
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

export const getAdminStatsV2 = async () => {
  if (pool) return dashboard.operationalStats();
  const all = await orderV2Repo.listOrdersV2({ limit: Infinity });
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
  const [all, reviews] = await Promise.all([orderV2Repo.listOrdersV2({ limit: Infinity }), getReviewStats()]);

  const byDistrict = {};
  const byService = {};
  const byHour = {};
  let comparable = 0;
  let adjustedCount = 0;
  let totalAbsDiff = 0;
  const hourFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    hour12: false,
  });

  for (const order of all) {
    const dist = order.dropoff_district || 'Belum Terpetakan';
    byDistrict[dist] = (byDistrict[dist] || 0) + 1;

    const svc = order.service_type || 'unknown';
    byService[svc] = (byService[svc] || 0) + 1;

    const witaHour = hourFormatter.format(new Date(order.created_at));
    const hourKey = `${witaHour === '24' ? '00' : witaHour}:00`;
    byHour[hourKey] = (byHour[hourKey] || 0) + 1;

    const init = Number(order.initial_estimated_price) || 0;
    const fin = Number(order.final_price) || init;
    if (order.status !== 'COMPLETED' || init <= 0) continue;
    comparable++;
    if (fin !== init) {
      adjustedCount += 1;
      totalAbsDiff += Math.abs(fin - init);
    }
  }

  return {
    total_orders: all.length,
    reviews,
    by_district: Object.entries(byDistrict)
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count),
    by_service: Object.entries(byService)
      .map(([service_type, count]) => ({ service_type, count }))
      .sort((a, b) => b.count - a.count),
    by_hour: Object.entries(byHour)
      .map(([hour, count]) => ({ hour, count }))
      .sort((a, b) => a.hour.localeCompare(b.hour)),
    pricing_accuracy: {
      adjusted_orders: adjustedCount,
      adjustment_rate_pct: comparable > 0 ? Math.round((adjustedCount / comparable) * 10000) / 100 : 0,
      avg_abs_diff_idr: adjustedCount > 0 ? Math.round(totalAbsDiff / adjustedCount) : 0,
    },
  };
};

export default {
  listAdminOrders,
  getAdminOrderDetail,
  assignMitraByAdmin,
  finalizePriceByAdmin,
  cancelOrderByAdmin,
  createManualOrderV2,
  getAdminStatsV2,
  getAdminAnalytics,
  listReviews: dashboard.reviews,
};
