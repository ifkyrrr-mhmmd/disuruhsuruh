import { countCompletedByMitra } from '../repositories/orderV2.repository.js';
import { findById } from '../repositories/user.repository.js';
import orderV2Repo from '../repositories/orderV2.repository.js';
import orderDetailRepo from '../repositories/orderDetail.repository.js';
import paymentRepo from '../repositories/payment.repository.js';
import { predictMitraConditions } from './mitraPricing.service.js';
import { cleaningRequiresSurvey, isCleaningService } from './sopPricing.service.js';
import { generateDynamicQRIS } from '../adapters/midtrans.adapter.js';
import { AuthorizationError, ConflictError, InvariantError, NotFoundError } from '../exceptions/index.js';

const requireOwnedOrder = async (orderId, mitraId) => {
  const order = await orderV2Repo.findOrderById(orderId);
  if (!order) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }
  if (order.mitra_id !== mitraId) {
    throw new AuthorizationError('Anda tidak memiliki izin mengakses pesanan milik mitra lain.');
  }
  return order;
};

const requiresCleaningReview = (order) => cleaningRequiresSurvey({ ...order, service_details: order.dynamic_payload });

export async function getProfileStats(mitraId) {
  const [user, completed] = await Promise.all([findById(mitraId), countCompletedByMitra(mitraId)]);
  return { completed, rating: user?.rating == null ? null : Number(user.rating) };
}

export const listMitraOrders = async ({ mitraId, scope = 'active' }) => {
  const orders = await orderV2Repo.listOrdersV2({ mitraId, scope, limit: 100 });
  return orders.map((order) => ({ ...order, is_member: order.mitra_id !== mitraId, requires_survey: requiresCleaningReview(order) }));
};

export const getMitraOrderDetail = async ({ orderId, mitraId }) => {
  const order = await orderV2Repo.findOrderById(orderId);
  if (!order) throw new NotFoundError('Pesanan tidak ditemukan.');
  if (order.mitra_id !== mitraId && !order.member_ids?.includes(mitraId)) {
    throw new AuthorizationError('Anda bukan anggota tim pesanan ini.');
  }
  const [details, payment] = await Promise.all([
    orderDetailRepo.findDetailsByOrderId({ orderId: order.id, serviceType: order.service_type }),
    paymentRepo.findLatestByOrderId(order.id),
  ]);

  const finalPrice = Number(order.final_price) || 0;
  const reimbursement = Number(order.items_reimbursement_amount) || 0;

  return {
    ...order,
    requires_survey: requiresCleaningReview(order),
    total_payable: finalPrice + reimbursement,
    details,
    payment,
  };
};

export const startMitraOrder = async ({ orderId, mitraId, expectedStatus = 'MITRA_ASSIGNED' }) => {
  const order = await requireOwnedOrder(orderId, mitraId);
  if (order.status !== 'MITRA_ASSIGNED' || order.status !== expectedStatus) {
    throw new ConflictError(`Pesanan tidak berada pada status MITRA_ASSIGNED (saat ini: ${order.status}).`);
  }

  const updated = await orderV2Repo.atomicUpdateOrder({
    id: order.id,
    expectedStatus: 'MITRA_ASSIGNED',
    mitraId,
    updateFields: { status: 'IN_PROGRESS' },
  });
  if (!updated) {
    throw new ConflictError('Gagal memulai tugas karena status pesanan telah berubah.');
  }
  return updated;
};

export const repredictForMitra = async ({ orderId, mitraId, actualDetails = {}, shoppingPoint }) => {
  const order = await requireOwnedOrder(orderId, mitraId);
  if (order.status !== 'IN_PROGRESS') {
    throw new ConflictError('Harga hanya bisa dihitung ulang saat pesanan sedang dikerjakan.');
  }

  const { prediction, distance_km, route_is_estimate, geometry } = await predictMitraConditions(order, actualDetails, shoppingPoint);

  return {
    order_id: order.id,
    initial_estimated_price: Number(order.initial_estimated_price) || 0,
    prediction,
    distance_km,
    route_is_estimate,
    geometry,
  };
};

export const completeMatchByMitra = async ({
  orderId,
  mitraId,
  expectedStatus = 'IN_PROGRESS',
  expectedPrice,
  itemsReimbursementAmount = 0,
}) => {
  const order = await requireOwnedOrder(orderId, mitraId);
  if (order.status !== 'IN_PROGRESS' || order.status !== expectedStatus) {
    throw new ConflictError(`Pesanan harus berstatus IN_PROGRESS (saat ini: ${order.status}).`);
  }
  if (order.service_type === 'titip_beli' && (order.pickup_lat == null || order.pickup_lng == null)) {
    throw new InvariantError('Titik belanja aktual harus diajukan terlebih dahulu.');
  }
  if (isCleaningService(order.service_type)) {
    const details = await orderDetailRepo.findDetailsByOrderId({ orderId: order.id, serviceType: order.service_type });
    if (!Number(order.initial_estimated_price) || cleaningRequiresSurvey({ ...order, service_details: details?.initial ?? order.dynamic_payload })) {
      throw new InvariantError('Ajukan hasil survei ke admin sebelum menerbitkan tagihan cleaning.');
    }
  }

  const servicePrice = Number(order.final_price ?? order.initial_estimated_price);
  if (expectedPrice !== undefined && Number(expectedPrice) !== servicePrice) {
    throw new ConflictError('Biaya jasa sudah berubah. Muat ulang halaman.');
  }

  if (order.dynamic_payload?.vehicle_type === 'mobil' && order.dynamic_payload.needs_helper) {
    const updated = await orderV2Repo.atomicUpdateOrder({
      id: order.id, expectedStatus: 'IN_PROGRESS', mitraId,
      updateFields: { status: 'AWAITING_FINAL_PRICE', mitra_predicted_price: servicePrice,
        mitra_adjustment_notes: 'Konfirmasi total jasa termasuk biaya helper.' },
    });
    if (!updated) throw new ConflictError('Status pesanan sudah berubah.');
    return { order: updated, payment: null };
  }

  const reimbursement = order.service_type === 'titip_beli'
    ? Math.max(0, Math.round(Number(itemsReimbursementAmount) || 0))
    : 0;
  const totalPayable = servicePrice + reimbursement;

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
        expectedStatus: 'IN_PROGRESS',
        mitraId,
        updateFields: {
          final_price: servicePrice,
          items_reimbursement_amount: reimbursement,
          status: 'AWAITING_PAYMENT',
          qris_qr_url: qrisData?.qris_qr_url || null,
          payment_expiry_at: qrisData?.payment_expiry_at || null,
          payment_transaction_id: qrisData?.transaction_id || null,
        },
      },
      client
    );

    if (!updatedOrder) {
      throw new ConflictError('Status pesanan sudah berubah sebelum aksi selesai diproses.');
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

export const submitAdjustmentByMitra = async ({
  orderId,
  mitraId,
  expectedStatus = 'IN_PROGRESS',
  actualDetails = {},
  shoppingPoint,
  itemsReimbursementAmount = 0,
  mitraAdjustmentNotes,
}) => {
  const order = await requireOwnedOrder(orderId, mitraId);
  if (order.status !== 'IN_PROGRESS' || order.status !== expectedStatus) {
    throw new ConflictError(`Pengajuan penyesuaian hanya berlaku saat IN_PROGRESS (saat ini: ${order.status}).`);
  }

  const { prediction, details } = await predictMitraConditions(order, actualDetails, shoppingPoint);

  const reimbursement = order.service_type === 'titip_beli'
    ? Math.max(0, Math.round(Number(itemsReimbursementAmount) || 0))
    : 0;

  return orderV2Repo.withTransaction(async (client) => {
    const savedDetail = await orderDetailRepo.upsertDetail(
      { orderId: order.id, serviceType: order.service_type, phase: 'actual', details },
      client
    );

    const updatedOrder = await orderV2Repo.atomicUpdateOrder(
      {
        id: order.id,
        expectedStatus: 'IN_PROGRESS',
        mitraId,
        updateFields: {
          ...(prediction.helper_fee && { dynamic_payload: { ...order.dynamic_payload, included_helper_fee: prediction.helper_fee } }),
          mitra_predicted_price: prediction.recommended_price,
          items_reimbursement_amount: reimbursement,
          mitra_adjustment_notes: String(mitraAdjustmentNotes || '').trim(),
          status: 'AWAITING_FINAL_PRICE',
        },
      },
      client
    );

    if (!updatedOrder) {
      throw new ConflictError('Status pesanan sudah berubah sebelum pengajuan disimpan.');
    }

    return { order: updatedOrder, actual_detail: savedDetail, prediction };
  });
};

export const confirmCodByMitra = async ({
  orderId,
  mitraId,
  expectedStatus = 'AWAITING_PAYMENT',
  expectedAmount,
}) => {
  const order = await requireOwnedOrder(orderId, mitraId);
  if (order.status !== 'AWAITING_PAYMENT' || order.status !== expectedStatus) {
    throw new ConflictError(`Konfirmasi tunai hanya berlaku saat AWAITING_PAYMENT (saat ini: ${order.status}).`);
  }

  const latestPayment = await paymentRepo.findLatestByOrderId(order.id);
  const activeMethod = latestPayment?.method || order.payment_method;
  if (activeMethod !== 'COD') {
    throw new InvariantError('Pesanan ini menggunakan metode QRIS. Menunggu verifikasi pembayaran QRIS.');
  }

  const actualAmount = latestPayment
    ? Number(latestPayment.amount)
    : (Number(order.final_price) || 0) + (Number(order.items_reimbursement_amount) || 0);

  if (Number(expectedAmount) !== actualAmount) {
    throw new ConflictError(`Nominal tagihan terbaru adalah Rp${actualAmount.toLocaleString('id-ID')}. Harap konfirmasi ulang.`);
  }

  return orderV2Repo.withTransaction(async (client) => {
    const updatedOrder = await orderV2Repo.atomicUpdateOrder(
      {
        id: order.id,
        expectedStatus: 'AWAITING_PAYMENT',
        mitraId,
        updateFields: {
          status: 'COMPLETED',
          payment_status: 'PAID',
        },
      },
      client
    );
    if (!updatedOrder) {
      throw new ConflictError('Status pesanan sudah berubah.');
    }

    let paidPayment = null;
    if (latestPayment) {
      paidPayment = await paymentRepo.markPaymentPaid(latestPayment.id, order.id, client);
    }

    return { order: updatedOrder, payment: paidPayment };
  });
};

export default {
  getProfileStats,
  listMitraOrders,
  getMitraOrderDetail,
  startMitraOrder,
  repredictForMitra,
  completeMatchByMitra,
  submitAdjustmentByMitra,
  confirmCodByMitra,
};
