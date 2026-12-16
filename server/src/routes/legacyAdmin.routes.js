import Joi from 'joi';
import { validate } from '../middlewares/validate.js';
import { personName } from '../validators/personName.js';
import { Router } from 'express';
import {
  getOrders,
  getOrderStats,
  approveOrder,
  updateStatus,
  exportOrdersCsv,
  createManualOrder,
} from '../controllers/legacyAdmin.controller.js';
import {
  requestRefund,
  getRefunds,
  completeRefund,
} from '../controllers/refund.controller.js';
import { authenticate, authorizeRole } from '../middlewares/auth.js';
import { rateLimit } from '../middlewares/rateLimit.js';

const router = Router();

// These legacy handlers validate the other fields themselves.
const mitraFields = Joi.object({ assigned_mitra_name: personName.allow(null, '') }).unknown(true);
const manualFields = mitraFields.keys({ customer_name: personName.required() });
const refundFields = Joi.object({ account_holder_name: personName.required() }).unknown(true);

// Customer Facing Refund Submission
router.post('/orders/:nanoId/refund-request', rateLimit({ max: 5 }), validate(refundFields), requestRefund);

// Protected Admin Routes
router.use('/admin', authenticate, authorizeRole('ADMIN'));

router.get('/admin/stats', getOrderStats);
router.get('/admin/orders', getOrders);
router.post('/admin/orders', validate(manualFields), createManualOrder);
router.patch('/admin/orders/:id/approve', validate(mitraFields), approveOrder);
router.patch('/admin/orders/:id/status', validate(mitraFields), updateStatus);
router.get('/admin/export', exportOrdersCsv);

// Refund management
router.get('/admin/refunds', getRefunds);
router.patch('/admin/refunds/:id/complete', completeRefund);

export default router;
