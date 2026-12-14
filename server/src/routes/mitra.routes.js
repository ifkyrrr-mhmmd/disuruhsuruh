import { Router } from 'express';
import mitraController from '../controllers/mitra.controller.js';
import { authenticate, authorizeRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  uuidParamSchema,
  mitraStartSchema,
  mitraRepredictSchema,
  mitraCompleteMatchSchema,
  mitraSubmitAdjustmentSchema,
  mitraConfirmCodSchema,
} from '../validators/orderV2.validator.js';

const router = Router();

const requireMitra = [authenticate, authorizeRole('MITRA')];

router.get('/mitra/profile-stats', ...requireMitra, mitraController.profileStats);
router.get('/mitra/orders', ...requireMitra, mitraController.listOrders);

router.get(
  '/mitra/orders/:id',
  ...requireMitra,
  validate(uuidParamSchema, 'params'),
  mitraController.getOrderDetail
);

router.patch(
  '/mitra/orders/:id/start',
  ...requireMitra,
  validate(uuidParamSchema, 'params'),
  validate(mitraStartSchema),
  mitraController.startOrder
);

router.post(
  '/mitra/orders/:id/repredict',
  ...requireMitra,
  validate(uuidParamSchema, 'params'),
  validate(mitraRepredictSchema),
  mitraController.repredictOrder
);

router.post(
  '/mitra/orders/:id/complete-match',
  ...requireMitra,
  validate(uuidParamSchema, 'params'),
  validate(mitraCompleteMatchSchema),
  mitraController.completeMatch
);

router.post(
  '/mitra/orders/:id/submit-adjustment',
  ...requireMitra,
  validate(uuidParamSchema, 'params'),
  validate(mitraSubmitAdjustmentSchema),
  mitraController.submitAdjustment
);

router.post(
  '/mitra/orders/:id/confirm-cod',
  ...requireMitra,
  validate(uuidParamSchema, 'params'),
  validate(mitraConfirmCodSchema),
  mitraController.confirmCod
);

export default router;
