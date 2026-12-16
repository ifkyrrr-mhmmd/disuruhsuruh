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

// Customer Facing Refund Submission
router.post('/orders/:nanoId/refund-request', rateLimit({ max: 5 }), requestRefund);

// Protected Admin Routes
router.use('/admin', authenticate, authorizeRole('ADMIN'));

router.get('/admin/stats', getOrderStats);
router.get('/admin/orders', getOrders);
router.post('/admin/orders', createManualOrder);
router.patch('/admin/orders/:id/approve', approveOrder);
router.patch('/admin/orders/:id/status', updateStatus);
router.get('/admin/export', exportOrdersCsv);

// Refund management
router.get('/admin/refunds', getRefunds);
router.patch('/admin/refunds/:id/complete', completeRefund);

export default router;
