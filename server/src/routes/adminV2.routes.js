import { Router } from 'express';
import adminV2Controller from '../controllers/adminV2.controller.js';
import { authenticate, authorizeRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  uuidParamSchema,
  adminAssignMitraSchema,
  adminFinalizePriceSchema,
  adminCancelOrderSchema,
  adminManualOrderV2Schema,
} from '../validators/orderV2.validator.js';

import { analyticsQuery, reviewQuery } from '../validators/dashboard.validator.js';

const router = Router();

const requireAdmin = [authenticate, authorizeRole('ADMIN')];

router.get('/admin/stats', ...requireAdmin, adminV2Controller.getStats);
router.get('/admin/analytics', ...requireAdmin, validate(analyticsQuery, 'query'), adminV2Controller.getAnalytics);
router.get('/admin/reviews', ...requireAdmin, validate(reviewQuery, 'query'), adminV2Controller.listReviews);
router.get('/admin/orders', ...requireAdmin, adminV2Controller.listOrders);

router.post(
  '/admin/orders/manual',
  ...requireAdmin,
  validate(adminManualOrderV2Schema),
  adminV2Controller.createManualOrder
);

router.get(
  '/admin/orders/:id',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  adminV2Controller.getOrderDetail
);

router.post(
  '/admin/orders/:id/review/analyze',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  adminV2Controller.retryReviewAnalysis
);

router.patch(
  '/admin/orders/:id/assign',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  validate(adminAssignMitraSchema),
  adminV2Controller.assignMitra
);

router.patch(
  '/admin/orders/:id/finalize-price',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  validate(adminFinalizePriceSchema),
  adminV2Controller.finalizePrice
);

router.patch(
  '/admin/orders/:id/cancel',
  ...requireAdmin,
  validate(uuidParamSchema, 'params'),
  validate(adminCancelOrderSchema),
  adminV2Controller.cancelOrder
);

export default router;
