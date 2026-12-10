import { Router } from 'express';
import chatController from '../controllers/chat.controller.js';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { chatMessageSchema, chatSessionParamSchema } from '../validators/chat.validator.js';

const router = Router();

router.post('/chat/warmup', rateLimit({ max: 30 }), chatController.warmup);

router.post(
  '/chat',
  rateLimit({ max: 20, message: 'Terlalu banyak pesan ke asisten. Coba lagi sebentar lagi.' }),
  validate(chatMessageSchema),
  chatController.sendMessage
);

router.get(
  '/chat/:sessionToken',
  rateLimit({ max: 60 }),
  validate(chatSessionParamSchema, 'params'),
  chatController.getHistory
);

export default router;
