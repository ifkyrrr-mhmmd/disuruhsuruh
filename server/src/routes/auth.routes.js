import { Router } from 'express';
import authController from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { loginSchema, refreshSchema, logoutSchema } from '../validators/auth.validator.js';

const router = Router();

router.post(
  '/auth/login',
  rateLimit({ max: 8, message: 'Terlalu banyak percobaan login. Coba lagi 15 menit.' }),
  validate(loginSchema),
  authController.login
);
router.put('/auth/refresh', validate(refreshSchema), authController.refresh);
router.delete('/auth/logout', validate(logoutSchema), authController.logout);
router.get('/auth/me', authenticate, authController.getMe);

export default router;
