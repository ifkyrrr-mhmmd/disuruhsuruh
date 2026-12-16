import { Router } from 'express';
import orderController from '../controllers/order.controller.js';
import { getAdminPhone } from '../services/contact.service.js';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import {
  nanoIdParamSchema,
  routeQuerySchema,
  estimateSchema,
  createCustomerOrderSchema,
  customerCancelSchema,
  customerReviewSchema,
  switchPaymentMethodSchema,
} from '../validators/order.validator.js';

const router = Router();

router.get('/services', rateLimit({ max: 120 }), orderController.getServices);

router.get('/contact', rateLimit({ max: 120 }), async (req, res) => {
  res.json({ status: 'success', data: { whatsapp: await getAdminPhone() } });
});

router.get(
  '/pricing/route',
  rateLimit({ max: 60 }),
  validate(routeQuerySchema, 'query'),
  orderController.getRoute
);

router.post(
  '/pricing/estimate',
  rateLimit({ max: 20, windowMs: 60_000 }),
  validate(estimateSchema),
  orderController.estimatePrice
);

router.post(
  '/orders',
  rateLimit({ max: 15, message: 'Terlalu banyak pengajuan pesanan. Coba lagi nanti.' }),
  validate(createCustomerOrderSchema),
  orderController.createOrder
);

router.get(
  '/orders/:nanoId',
  rateLimit({ max: 120, windowMs: 60_000 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 45, windowMs: 60_000, perOrder: true }),
  orderController.trackOrder
);

router.post(
  '/orders/:nanoId/review',
  rateLimit({ max: 60 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 10, perOrder: true }),
  validate(customerReviewSchema),
  orderController.submitReview
);

router.patch(
  '/orders/:nanoId/cancel',
  rateLimit({ max: 60 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 10, perOrder: true }),
  validate(customerCancelSchema),
  orderController.cancelOrder
);

router.patch(
  '/orders/:nanoId/payment-method',
  rateLimit({ max: 60 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 15, perOrder: true }),
  validate(switchPaymentMethodSchema),
  orderController.switchPaymentMethod
);

export default router;
