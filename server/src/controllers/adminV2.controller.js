import orderAdminService from '../services/orderAdmin.service.js';
import * as orderReviewService from '../services/orderReview.service.js';

const getAdminId = (req) => req.user?.userId || req.user?.sub || null;

export const getStats = async (req, res, next) => {
  try {
    const data = await orderAdminService.getAdminStatsV2();
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const getAnalytics = async (req, res, next) => {
  try {
    const data = await orderAdminService.getAdminAnalytics(req.query);
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export async function listReviews(req, res, next) {
  try {
    const data = await orderAdminService.listReviews(req.query);
    res.json({ status: 'success', data });
  } catch (err) {
    next(err);
  }
}

export const listOrders = async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const orders = await orderAdminService.listAdminOrders({
      status: req.query.status || undefined,
      search: String(req.query.q || '').trim().slice(0, 100),
      district: req.query.district || undefined,
      serviceType: req.query.service || undefined,
      limit,
      offset,
    });
    return res.status(200).json({ status: 'success', data: { total: orders.length, orders } });
  } catch (err) {
    return next(err);
  }
};

export const getOrderDetail = async (req, res, next) => {
  try {
    const data = await orderAdminService.getAdminOrderDetail(req.params.id);
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const retryReviewAnalysis = async (req, res, next) => {
  try {
    await orderReviewService.retryReviewAnalysis(req.params.id);
    return res.status(200).json({ status: 'success', message: 'Hasil analisis tersedia.' });
  } catch (err) {
    return next(err);
  }
};

export const createManualOrder = async (req, res, next) => {
  try {
    const data = await orderAdminService.createManualOrderV2({
      adminId: getAdminId(req),
      payload: req.body,
    });
    return res.status(201).json({
      status: 'success',
      message: 'Pesanan manual berhasil dibuat.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const assignMitra = async (req, res, next) => {
  try {
    const data = await orderAdminService.assignMitraByAdmin({
      orderId: req.params.id,
      mitraId: req.body.mitra_id,
      memberIds: req.body.member_ids,
      cleaningPlan: req.body.cleaning_plan,
      expectedStatus: req.body.expected_status,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Mitra berhasil ditugaskan.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const finalizePrice = async (req, res, next) => {
  try {
    const data = await orderAdminService.finalizePriceByAdmin({
      orderId: req.params.id,
      adminId: getAdminId(req),
      expectedStatus: req.body.expected_status,
      expectedMitraPrice: req.body.expected_mitra_price,
      decision: req.body.decision,
      finalPrice: req.body.final_price,
      priceOverrideReason: req.body.price_override_reason,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Harga final disetujui dan tagihan diterbitkan.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const cancelOrder = async (req, res, next) => {
  try {
    const data = await orderAdminService.cancelOrderByAdmin({
      orderId: req.params.id,
      expectedStatus: req.body.expected_status,
      reason: req.body.reason,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Pesanan dibatalkan oleh Admin.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export default {
  getStats,
  getAnalytics,
  listReviews,
  listOrders,
  getOrderDetail,
  retryReviewAnalysis,
  createManualOrder,
  assignMitra,
  finalizePrice,
  cancelOrder,
};
