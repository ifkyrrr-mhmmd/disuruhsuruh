import { Router } from 'express';
import userController from '../controllers/user.controller.js';
import { authenticate, authorizeRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  userIdParamSchema,
  listUsersQuerySchema,
  createUserSchema,
  updateUserStatusSchema,
  resetPasswordSchema,
  updateAvailabilitySchema,
} from '../validators/user.validator.js';

const router = Router();

router.get(
  '/admin/users',
  authenticate,
  authorizeRole('ADMIN'),
  validate(listUsersQuerySchema, 'query'),
  userController.listUsers
);

router.post(
  '/admin/users',
  authenticate,
  authorizeRole('ADMIN'),
  validate(createUserSchema),
  userController.createUser
);

router.patch(
  '/admin/users/:id/status',
  authenticate,
  authorizeRole('ADMIN'),
  validate(userIdParamSchema, 'params'),
  validate(updateUserStatusSchema),
  userController.updateUserStatus
);

router.patch(
  '/admin/users/:id/reset-password',
  authenticate,
  authorizeRole('ADMIN'),
  validate(userIdParamSchema, 'params'),
  validate(resetPasswordSchema),
  userController.resetUserPassword
);

router.patch(
  '/mitra/availability',
  authenticate,
  authorizeRole('MITRA'),
  validate(updateAvailabilitySchema),
  userController.updateMitraAvailability
);

export default router;
