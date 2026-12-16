import { personName } from './personName.js';
import Joi from 'joi';

const phonePattern = /^(\+62|62|0)8[1-9][0-9]{7,11}$/;

export const userIdParamSchema = Joi.object({
  id: Joi.string().uuid({ version: 'uuidv4' }).required(),
});

export const listUsersQuerySchema = Joi.object({
  role: Joi.string().valid('ADMIN', 'MITRA'),
  available: Joi.boolean(),
  active: Joi.boolean(),
});

export const createUserSchema = Joi.object({
  name: personName.required(),
  username: Joi.string().trim().alphanum().min(3).max(50).required(),
  phone: Joi.string().trim().pattern(phonePattern).required().messages({
    'string.pattern.base': 'Nomor WhatsApp harus berformat Indonesia (08... atau +628...)',
  }),
  password: Joi.string().min(8).max(128).required(),
  role: Joi.string().valid('ADMIN', 'MITRA').required(),
});

export const updateUserStatusSchema = Joi.object({
  is_active: Joi.boolean().required(),
});

export const resetPasswordSchema = Joi.object({
  new_password: Joi.string().min(8).max(128).required(),
});

export const updateAvailabilitySchema = Joi.object({
  is_available: Joi.boolean().required(),
});

export default {
  userIdParamSchema,
  listUsersQuerySchema,
  createUserSchema,
  updateUserStatusSchema,
  resetPasswordSchema,
  updateAvailabilitySchema,
};
