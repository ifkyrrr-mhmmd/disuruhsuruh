import { exportOrdersCsv } from '../controllers/export.controller.js';
import { Router } from 'express';
import multer from 'multer';
import Joi from 'joi';
import adminController from '../controllers/admin.controller.js';
import { authenticate, authorizeRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  uuidParamSchema,
  adminAssignMitraSchema,
  adminFinalizePriceSchema,
  adminCancelOrderSchema,
  adminManualOrderSchema,
} from '../validators/order.validator.js';

import { analyticsQuery, reviewQuery } from '../validators/dashboard.validator.js';

const router = Router();

const requireAdmin = [authenticate, authorizeRole('ADMIN')];

const readDataset = multer({ limits: { files: 1, fileSize: 5 * 1024 * 1024, fields: 0 } }).single('file');
const date = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((value, helpers) => {
  const day = new Date(value);
  return Number.isFinite(+day) && day.toISOString().startsWith(value) ? value : helpers.error('any.invalid');
});
const filters = Joi.object({
  page: Joi.number().integer().min(1), page_size: Joi.number().integer().min(1).max(100),
  start_date: date, end_date: date, month: Joi.string().max(30),
  staff_name: Joi.string().max(200), service_type: Joi.string().max(200), area: Joi.string().max(200),
});

router.get('/admin/export', ...requireAdmin, exportOrdersCsv);
router.get('/admin/stats', ...requireAdmin, adminController.getStats);
router.get('/admin/analytics', ...requireAdmin, validate(analyticsQuery, 'query'), adminController.getAnalytics);
router.get('/admin/reviews', ...requireAdmin, validate(reviewQuery, 'query'), adminController.listReviews);
router.get('/admin/analytics/business', ...requireAdmin, validate(filters, 'query'), adminController.getBusinessAnalytics);
router.get('/datasets', ...requireAdmin, adminController.listDatasets);
router.post('/upload', ...requireAdmin,
  validate(Joi.object({ replace_existing: Joi.boolean().default(false) }), 'query'),
  (req, res, next) => readDataset(req, res, (error) => {
    if (!error) return next();
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({
      status: 'fail', message: tooLarge ? 'Ukuran file maksimal 5 MB.' : 'Unggah satu file pada kolom file.',
    });
  }),
  adminController.uploadDataset
);
router.get('/admin/orders', ...requireAdmin, adminController.listOrders);

router.post(
  '/admin/orders/manual',
  ...requireAdmin,
  validate(adminManualOrderSchema),
  adminController.createManualOrder
);

router.get(
  '/admin/orders/:id',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  adminController.getOrderDetail
);

router.post(
  '/admin/orders/:id/review/analyze',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  adminController.retryReviewAnalysis
);

router.patch(
  '/admin/orders/:id/assign',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  validate(adminAssignMitraSchema),
  adminController.assignMitra
);

router.patch(
  '/admin/orders/:id/finalize-price',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  validate(adminFinalizePriceSchema),
  adminController.finalizePrice
);

router.patch(
  '/admin/orders/:id/cancel',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  validate(adminCancelOrderSchema),
  adminController.cancelOrder
);

export default router;
