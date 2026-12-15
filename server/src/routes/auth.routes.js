import { Router } from 'express';
import authController from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { loginSchema, refreshSchema, logoutSchema } from '../validators/auth.validator.js';

const router = Router();

// Browser sessions go through /api/session. Only server clients may receive raw refresh tokens.
router.use(['/auth/login', '/auth/refresh', '/auth/logout'], (req, res, next) => {
  if (req.get('Origin') || req.get('Sec-Fetch-Site')) {
    return res.status(403).json({ status: 'fail', message: 'Gunakan portal untuk mengelola sesi.' });
  }
  return next();
});

router.post(
  '/auth/login',
  rateLimit({ max: 100 }),
  validate(loginSchema),
  rateLimit({ max: 8, byAccount: true, message: 'Terlalu banyak percobaan login. Coba lagi 15 menit.' }),
  authController.login
);
router.put('/auth/refresh', rateLimit({ max: 180, windowMs: 60000 }), validate(refreshSchema), authController.refresh);
router.delete('/auth/logout', rateLimit({ max: 100, windowMs: 60000 }), validate(logoutSchema), authController.logout);
router.get('/auth/me', authenticate, authController.getMe);

export default router;
