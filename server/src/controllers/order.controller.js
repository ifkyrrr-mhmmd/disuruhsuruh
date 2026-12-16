import orderCustomerService from '../services/orderCustomer.service.js';
import * as orderReviewService from '../services/orderReview.service.js';

export const getServices = async (req, res, next) => {
  try {
    const data = await orderCustomerService.getCatalogMetadata();
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const getRoute = async (req, res, next) => {
  try {
    const data = await orderCustomerService.calculateValidatedRoute(req.query);
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const estimatePrice = async (req, res, next) => {
  try {
    const data = await orderCustomerService.estimateServicePrice(req.body);
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const createOrder = async (req, res, next) => {
  try {
    const data = await orderCustomerService.createCustomerOrder(req.body);
    return res.status(201).json({
      status: 'success',
      message: 'Pesanan berhasil diajukan. Menunggu konfirmasi Admin.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const trackOrder = async (req, res, next) => {
  try {
    const data = await orderCustomerService.getPublicTracking(req.params.nanoId);
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return next(err);
  }
};

export const submitReview = async (req, res, next) => {
  try {
    const data = await orderReviewService.submitReview(req.params.nanoId, req.body);
    return res.status(201).json({ status: 'success', message: 'Penilaian berhasil disimpan.', data });
  } catch (err) {
    return next(err);
  }
};

export const cancelOrder = async (req, res, next) => {
  try {
    const data = await orderCustomerService.cancelByCustomer({
      nanoId: req.params.nanoId,
      expectedStatus: req.body?.expected_status,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Pesanan berhasil dibatalkan.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const switchPaymentMethod = async (req, res, next) => {
  try {
    const data = await orderCustomerService.switchPaymentMethodByCustomer({
      nanoId: req.params.nanoId,
      paymentMethod: req.body.payment_method,
      expectedStatus: req.body.expected_status,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Metode pembayaran berhasil diperbarui.',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export default {
  getServices,
  getRoute,
  estimatePrice,
  createOrder,
  trackOrder,
  submitReview,
  cancelOrder,
  switchPaymentMethod,
};
