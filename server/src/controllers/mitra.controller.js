import orderMitraService from '../services/orderMitra.service.js';

const getMitraId = (req) => req.user.userId || req.user.sub;

export async function profileStats(req, res, next) {
  try {
    const data = await orderMitraService.getProfileStats(getMitraId(req));
    res.json({ status: 'success', data });
  } catch (err) {
    next(err);
  }
}

export const listOrders = async (req, res, next) => {
  try {
    const scope = req.query.scope === 'history' ? 'history' : 'active';
    const orders = await orderMitraService.listMitraOrders({ mitraId: getMitraId(req), scope });
    return res.status(200).json({ status: 'success', data: { total: orders.length, orders } });
  } catch (err) {
    return next(err);
  }
};

export const getOrderDetail = async (req, res, next) => {
  try {
    const data = await orderMitraService.getMitraOrderDetail({
      orderId: req.params.id,
      mitraId: getMitraId(req),
    });
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const startOrder = async (req, res, next) => {
  try {
    const data = await orderMitraService.startMitraOrder({
      orderId: req.params.id,
      mitraId: getMitraId(req),
      expectedStatus: req.body.expected_status,
    });
    return res.status(200).json({ status: 'success', message: 'Status diubah menjadi sedang dikerjakan.', data });
  } catch (err) {
    return next(err);
  }
};

export const repredictOrder = async (req, res, next) => {
  try {
    const data = await orderMitraService.repredictForMitra({
      orderId: req.params.id,
      mitraId: getMitraId(req),
      actualDetails: req.body.actual_details,
      shoppingPoint: req.body.shopping_point,
    });
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const completeMatch = async (req, res, next) => {
  try {
    const data = await orderMitraService.completeMatchByMitra({
      orderId: req.params.id,
      mitraId: getMitraId(req),
      expectedStatus: req.body.expected_status,
      expectedPrice: req.body.expected_price,
      itemsReimbursementAmount: req.body.items_reimbursement_amount,
    });
    return res.status(200).json({ status: 'success', message: data.payment ? 'Tagihan final diterbitkan.' : 'Menunggu finalisasi admin.', data });
  } catch (err) {
    return next(err);
  }
};

export const submitAdjustment = async (req, res, next) => {
  try {
    const data = await orderMitraService.submitAdjustmentByMitra({
      orderId: req.params.id,
      mitraId: getMitraId(req),
      expectedStatus: req.body.expected_status,
      actualDetails: req.body.actual_details,
      shoppingPoint: req.body.shopping_point,
      itemsReimbursementAmount: req.body.items_reimbursement_amount,
      mitraAdjustmentNotes: req.body.mitra_adjustment_notes,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Pengajuan penyesuaian harga dikirim ke Admin untuk finalisasi.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const confirmCod = async (req, res, next) => {
  try {
    const data = await orderMitraService.confirmCodByMitra({
      orderId: req.params.id,
      mitraId: getMitraId(req),
      expectedStatus: req.body.expected_status,
      expectedAmount: req.body.expected_amount,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Pembayaran tunai terkonfirmasi dan pesanan selesai.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export default {
  profileStats,
  listOrders,
  getOrderDetail,
  startOrder,
  repredictOrder,
  completeMatch,
  submitAdjustment,
  confirmCod,
};
