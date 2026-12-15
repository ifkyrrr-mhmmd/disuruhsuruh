import { redactContacts } from '../utils/privacy.js';
import axios from 'axios';
import Joi from 'joi';

const probability = Joi.number().min(0).max(1);
const predictionSchema = Joi.object({
  sentiment: Joi.string().valid('positive', 'negative').required(),
  label: Joi.number().valid(0, 1).required(),
  confidence: probability.required(),
  probabilities: Joi.alternatives().try(
    Joi.object().pattern(/.*/, probability).min(2),
    Joi.array().items(probability).length(2)
  ).required(),
  needs_manual_review: Joi.boolean().required(),
  model_version: Joi.string().max(200),
  latency_ms: Joi.number().min(0),
}).required();

export const predictSentiment = async ({ text, serviceCategory, orderId }) => {
  const base = process.env.SENTIMENT_API_URL?.trim() || 'https://disuruhsuruh-sentiment-api.onrender.com';
  const { data } = await axios.post(base.replace(/\/+$/, '') + '/predict', {
    text: redactContacts(text),
    service_category: serviceCategory,
    order_id: orderId,
  }, { maxRedirects: 0, timeout: Number(process.env.SENTIMENT_TIMEOUT_MS) || 60000 });

  const { value, error } = predictionSchema.validate(data, { stripUnknown: true, convert: false });
  if (error || value.label !== Number(value.sentiment === 'positive')) {
    throw new Error('Format respons analisis sentimen tidak sesuai.');
  }
  return value;
};
