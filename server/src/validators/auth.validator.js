import Joi from 'joi';

export const loginSchema = Joi.object({
  portal: Joi.string().valid('admin', 'mitra').required(),
  username: Joi.string().trim().min(3).max(50).required(),
  password: Joi.string().min(8).max(128).required(),
});

export const refreshSchema = Joi.object({
  refresh_token: Joi.string().trim().min(20).required(),
});

export const logoutSchema = Joi.object({
  refresh_token: Joi.string().trim().min(20).required(),
});

export default { loginSchema, refreshSchema, logoutSchema };
