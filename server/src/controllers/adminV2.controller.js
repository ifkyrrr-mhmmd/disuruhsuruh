import orderAdminService from '../services/orderAdmin.service.js';
import * as orderReviewService from '../services/orderReview.service.js';
import { getActiveDatasets, saveDataset } from '../repositories/analyticsDataset.repository.js';
import { monthLabel, preprocessDataset } from '../services/analyticsDataset.service.js';
import { analyzeDatasets } from '../services/businessAnalytics.service.js';
import { ClientError } from '../exceptions/index.js';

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
const datasetInfo = (datasets) => ({
  total_files: datasets.length,
  files: datasets.map(({ filename, updated_at, bytes, records }) => ({
    filename, updated_at, size_kb: Math.round(bytes / 1024 * 100) / 100,
    total_valid_rows: records.length,
    detected_periods: [...new Set(records.map((r) => r.period_key))].sort().map(monthLabel),
  })),
});

export const uploadDataset = async (req, res, next) => {
  try {
    if (!req.file) throw new ClientError('Pilih file transaksi yang akan diunggah.');
    const { originalname: filename, buffer } = req.file;
    const records = preprocessDataset(filename, buffer);
    await saveDataset(filename, buffer, records, req.query.replace_existing);
    const { files } = datasetInfo([{ filename, bytes: buffer.length, records }]);
    res.status(201).json({ status: 'success', data: files[0] });
  } catch (error) {
    next(error);
  }
};

export const listDatasets = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: datasetInfo(await getActiveDatasets()) });
  } catch (error) {
    next(error);
  }
};

export const getBusinessAnalytics = async (req, res, next) => {
  try {
    const files = await getActiveDatasets();
    const data = { ...datasetInfo(files), ...analyzeDatasets(files, req.query) };
    res.json({ status: 'success', data });
  } catch (error) {
    next(error);
  }
};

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
  getBusinessAnalytics,
  uploadDataset,
  listDatasets,
  listOrders,
  getOrderDetail,
  retryReviewAnalysis,
  createManualOrder,
  assignMitra,
  finalizePrice,
  cancelOrder,
};
