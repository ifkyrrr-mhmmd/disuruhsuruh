import Joi from 'joi';

const date = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((value, helpers) => {
    const day = new Date(value);
    return value.startsWith('0000') || isNaN(day) || day.toISOString().slice(0, 10) !== value
      ? helpers.error('any.invalid')
      : value;
  });
const filters = {
  from: date,
  to: date,
  service: Joi.string().valid(
    'antar_barang',
    'titip_beli',
    'cleaning_rumah',
    'cleaning_tandon',
    'layanan_lainnya',
  ),
};
const range = (v, h) => (v.from && v.to && v.from > v.to ? h.error('any.invalid') : v);
export const analyticsQuery = Joi.object({
  ...filters,
  method: Joi.string().valid('COD', 'QRIS_DIGITAL'),
}).custom(range);
export const reviewQuery = Joi.object({
  ...filters,
  mitra: Joi.string().uuid(),
  rating: Joi.number().integer().min(1).max(5),
  q: Joi.string().trim().max(100),
  kind: Joi.string().valid('positive', 'negative', 'stars'),
  sort: Joi.string().valid('oldest', 'newest'),
  page: Joi.number().integer().min(1).max(1000000).default(1),
}).custom(range);
