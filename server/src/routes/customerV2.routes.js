import { Router } from 'express';
import orderV2Controller from '../controllers/orderV2.controller.js';
import { getAdminPhone } from '../services/contact.service.js';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import {
  nanoIdParamSchema,
  routeQuerySchema,
  estimateV2Schema,
  createCustomerOrderSchema,
  customerCancelSchema,
  customerReviewSchema,
  switchPaymentMethodSchema,
} from '../validators/orderV2.validator.js';

const router = Router();

router.get('/services', rateLimit({ max: 120 }), orderV2Controller.getServices);

router.get('/contact', rateLimit({ max: 120 }), async (req, res) => {
  res.json({ status: 'success', data: { whatsapp: await getAdminPhone() } });
});

router.get(
  '/pricing/route',
  rateLimit({ max: 60 }),
  validate(routeQuerySchema, 'query'),
  orderV2Controller.getRoute
);

router.post(
  '/pricing/estimate',
  rateLimit({ max: 20, windowMs: 60_000 }),
  validate(estimateV2Schema),
  orderV2Controller.estimatePrice
);

router.post(
  '/orders',
  rateLimit({ max: 15, message: 'Terlalu banyak pengajuan pesanan. Coba lagi nanti.' }),
  validate(createCustomerOrderSchema),
  orderV2Controller.createOrder
);

router.get(
  '/orders/:nanoId',
  rateLimit({ max: 120, windowMs: 60_000 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 45, windowMs: 60_000, perOrder: true }),
  orderV2Controller.trackOrder
);

router.post(
  '/orders/:nanoId/review',
  rateLimit({ max: 60 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 10, perOrder: true }),
  validate(customerReviewSchema),
  orderV2Controller.submitReview
);

router.patch(
  '/orders/:nanoId/cancel',
  rateLimit({ max: 60 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 10, perOrder: true }),
  validate(customerCancelSchema),
  orderV2Controller.cancelOrder
);

router.patch(
  '/orders/:nanoId/payment-method',
  rateLimit({ max: 60 }),
  validate(nanoIdParamSchema, 'params'),
  rateLimit({ max: 15, perOrder: true }),
  validate(switchPaymentMethodSchema),
  orderV2Controller.switchPaymentMethod
);

export default router;
