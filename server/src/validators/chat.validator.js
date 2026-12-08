import Joi from 'joi';

export const chatMessageSchema = Joi.object({
  session_token: Joi.string().trim().min(8).max(64).pattern(/^[a-zA-Z0-9_-]+$/).allow('', null),
  persist_history: Joi.boolean().default(true),
  message: Joi.string().trim().min(1).max(500).required(),
});

export const chatSessionParamSchema = Joi.object({
  sessionToken: Joi.string().trim().min(8).max(64).pattern(/^[a-zA-Z0-9_-]+$/).required(),
});

export default { chatMessageSchema, chatSessionParamSchema };
