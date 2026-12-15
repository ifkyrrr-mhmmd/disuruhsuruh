import Joi from 'joi';
import { SAMARINDA_DISTRICTS } from '../utils/geo.js';
import { SAMARINDA_SHOPPING_LOCATIONS } from '../services/sopPricing.service.js';

const phonePattern = /^(\+62|62|0)8[1-9][0-9]{7,11}$/;
const serviceTypes = ['antar_barang', 'titip_beli', 'cleaning_rumah', 'cleaning_tandon', 'layanan_lainnya'];
const customerServiceTypes = ['antar_barang', 'titip_beli', 'cleaning_rumah', 'cleaning_tandon'];

const deliveryDetailsSchema = Joi.object({
  vehicle_type: Joi.string().valid('motor', 'mobil').default('motor'),
  additional_stops: Joi.number().integer().min(0).max(3).default(0),
  stop_notes: Joi.string().trim().max(500).allow('', null),
  urgency_level: Joi.string().valid('normal', 'reguler', 'urgent').default('normal'),
  needs_helper: Joi.when('vehicle_type', { is: 'mobil', then: Joi.boolean(), otherwise: Joi.strip() }),
  item_condition: Joi.string().valid('standard', 'heavy').default('standard'),
  is_night_order: Joi.boolean(),
  item_notes: Joi.string().trim().max(500).allow('', null),
});

export const shoppingDetailsSchema = Joi.object({
  shopping_location: Joi.string().trim().valid(...SAMARINDA_SHOPPING_LOCATIONS).empty('').allow(null).default(null),
  item_count: Joi.number().integer().min(1).max(100).default(1),
  store_count: Joi.number().integer().min(1).max(5).default(1),
  difficulty_item: Joi.string().valid('sederhana', 'sedang/banyak', 'sulit/khusus').default('sederhana'),
  difficulty_level: Joi.string().valid('sederhana', 'kompleks'),
  shopping_list: Joi.string().trim().max(2000).allow('', null).default(''),
  estimated_items_cost: Joi.number().min(0).max(20000000).default(0),
});

export const houseCleaningDetailsSchema = Joi.object({
  dirt_level: Joi.string().valid('light cleaning', 'general cleaning', 'heavy cleaning').default('general cleaning'),
  worker_count: Joi.number().integer().min(1).max(3).default(1),
  duration_hours: Joi.number().min(1).max(12.0).default(2.0),
  property_type: Joi.string().valid('kos', 'rumah', 'kantor').default('kos'),
  cleaner_gender_preference: Joi.string().valid('bebas', 'wanita', 'pria').default('bebas'),
  cleaning_notes: Joi.string().trim().max(500).allow('', null),
});

export const tankCleaningDetailsSchema = Joi.object({
  tank_count: Joi.number().integer().min(1).max(10).default(1),
  tank_capacity_label: Joi.string().valid('250-500 L', '600-1000 L', '1100-1500 L', '1600-2000 L', '2100-3000 L', '>3000 L').default('600-1000 L'),
  tank_position: Joi.string().valid('bawah', 'atap', 'menara').default('bawah'),
  dirt_level: Joi.string().valid('normal', 'kotor_berat', 'ekstrem').default('normal'),
  cleaning_notes: Joi.string().trim().max(500).allow('', null),
});

const serviceDetailsByType = (refField = 'service_type') =>
  Joi.alternatives().conditional(refField, {
    switch: [
      { is: 'antar_barang', then: deliveryDetailsSchema.default({}) },
      { is: 'titip_beli', then: shoppingDetailsSchema.default({}) },
      { is: 'cleaning_rumah', then: houseCleaningDetailsSchema.default({}) },
      { is: 'cleaning_tandon', then: tankCleaningDetailsSchema.default({}) },
    ],
    otherwise: Joi.object().unknown(true).default({}),
  });

export const uuidParamSchema = Joi.object({
  id: Joi.string().uuid({ version: 'uuidv4' }).required(),
});

export const nanoIdParamSchema = Joi.object({
  nanoId: Joi.string().trim().min(6).max(24).pattern(/^[a-zA-Z0-9_-]+$/).required(),
});

export const routeQuerySchema = Joi.object({
  pickup_lat: Joi.number().min(-90).max(90),
  pickup_lng: Joi.number().min(-180).max(180),
  dropoff_lat: Joi.number().min(-90).max(90).required(),
  dropoff_lng: Joi.number().min(-180).max(180).required(),
  service_type: Joi.string().valid(...customerServiceTypes).default('antar_barang'),
});

export const estimateV2Schema = Joi.object({
  service_type: Joi.string().valid(...customerServiceTypes).required(),
  distance_km: Joi.number().min(0).max(200).required(),
  pickup_district: Joi.string().valid(...SAMARINDA_DISTRICTS).allow(null, ''),
  dropoff_district: Joi.string().valid(...SAMARINDA_DISTRICTS).default('Samarinda Kota'),
  service_details: serviceDetailsByType('service_type'),
});

export const createCustomerOrderSchema = Joi.object({
  service_type: Joi.string().valid(...customerServiceTypes).required(),
  customer_name: Joi.string().trim().min(2).max(100).required(),
  customer_phone: Joi.string().trim().pattern(phonePattern).required(),
  pickup_address: Joi.string().trim().max(300).allow('', null),
  dropoff_address: Joi.string().trim().min(3).max(300).required(),
  pickup_lat: Joi.number().min(-90).max(90).allow(null),
  pickup_lng: Joi.number().min(-180).max(180).allow(null),
  dropoff_lat: Joi.number().min(-90).max(90).required(),
  dropoff_lng: Joi.number().min(-180).max(180).required(),
  preferred_payment_method: Joi.string().valid('COD', 'QRIS_DIGITAL').default('COD'),
  service_details: serviceDetailsByType('service_type'),
  shopping_items: Joi.when('service_type', {
    is: 'titip_beli',
    then: Joi.array().items(Joi.string().trim().min(1).max(160).pattern(/^[^\r\n]+$/)).min(1).max(100),
    otherwise: Joi.forbidden(),
  }),
});

export const customerCancelSchema = Joi.object({
  expected_status: Joi.string().valid('PENDING_REVIEW').default('PENDING_REVIEW'),
});

export const customerReviewSchema = Joi.object({
  rating: Joi.number().strict().integer().min(1).max(5).required(),
  text: Joi.string().trim().max(500).pattern(/^[^\0]*$/).allow('', null),
}).required();

export const switchPaymentMethodSchema = Joi.object({
  payment_method: Joi.string().valid('COD', 'QRIS_DIGITAL').required(),
  expected_status: Joi.string().valid('AWAITING_PAYMENT').default('AWAITING_PAYMENT'),
});

export const mitraStartSchema = Joi.object({
  expected_status: Joi.string().valid('MITRA_ASSIGNED').default('MITRA_ASSIGNED'),
});

const shoppingPointSchema = Joi.object({
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required(),
  address: Joi.string().trim().min(3).max(300),
});

export const mitraRepredictSchema = Joi.object({
  actual_details: Joi.object().unknown(true).required(),
  shopping_point: shoppingPointSchema,
});

export const mitraCompleteMatchSchema = Joi.object({
  expected_status: Joi.string().valid('IN_PROGRESS').default('IN_PROGRESS'),
  expected_price: Joi.number().min(0),
  items_reimbursement_amount: Joi.number().min(0).max(20000000).default(0),
});

export const mitraSubmitAdjustmentSchema = Joi.object({
  expected_status: Joi.string().valid('IN_PROGRESS').default('IN_PROGRESS'),
  actual_details: Joi.object().unknown(true).required(),
  shopping_point: shoppingPointSchema,
  items_reimbursement_amount: Joi.number().min(0).max(20000000).default(0),
  mitra_adjustment_notes: Joi.string().trim().min(3).max(500).required(),
});

export const mitraConfirmCodSchema = Joi.object({
  expected_status: Joi.string().valid('AWAITING_PAYMENT').default('AWAITING_PAYMENT'),
  expected_amount: Joi.number().min(0).required(),
});

export const adminAssignMitraSchema = Joi.object({
  cleaning_plan: Joi.object({
    worker_count: Joi.number().integer().min(1).max(3).required(),
    duration_hours: Joi.number().min(1).max(12).multiple(0.5).required(),
  }),
  member_ids: Joi.array().items(Joi.string().uuid().lowercase()).unique().max(2).default([]),
  mitra_id: Joi.string().uuid({ version: 'uuidv4' }).required(),
  expected_status: Joi.string().valid('PENDING_REVIEW', 'CONFIRMED', 'MITRA_ASSIGNED'),
});

export const adminFinalizePriceSchema = Joi.object({
  expected_status: Joi.string().valid('AWAITING_FINAL_PRICE').default('AWAITING_FINAL_PRICE'),
  expected_mitra_price: Joi.number().min(0),
  decision: Joi.string().valid('approve_mitra', 'override').required(),
  final_price: Joi.number().min(1000).max(100000000),
  price_override_reason: Joi.string().trim().min(3).max(500).allow('', null),
});

export const adminCancelOrderSchema = Joi.object({
  expected_status: Joi.string(),
  reason: Joi.string().trim().min(3).max(500).required(),
});

export const adminManualOrderV2Schema = Joi.object({
  service_type: Joi.string().valid(...serviceTypes).required(),
  customer_name: Joi.string().trim().min(2).max(100).required(),
  customer_phone: Joi.string().trim().pattern(phonePattern).required(),
  pickup_address: Joi.string().trim().max(300).allow('', null),
  dropoff_address: Joi.string().trim().min(3).max(300).required(),
  pickup_district: Joi.string().valid(...SAMARINDA_DISTRICTS).default('Samarinda Kota'),
  dropoff_district: Joi.string().valid(...SAMARINDA_DISTRICTS).default('Samarinda Kota'),
  distance_km: Joi.number().min(0).max(200).default(0),
  payment_method: Joi.string().valid('COD', 'QRIS_DIGITAL').default('COD'),
  service_details: serviceDetailsByType('service_type'),
  custom_service_notes: Joi.string().trim().max(1000).allow('', null),
  custom_final_price: Joi.number().min(0).max(100000000),
  mitra_id: Joi.string().uuid({ version: 'uuidv4' }).allow(null, ''),
});

export default {
  uuidParamSchema,
  nanoIdParamSchema,
  routeQuerySchema,
  estimateV2Schema,
  createCustomerOrderSchema,
  customerCancelSchema,
  customerReviewSchema,
  switchPaymentMethodSchema,
  mitraStartSchema,
  mitraRepredictSchema,
  mitraCompleteMatchSchema,
  mitraSubmitAdjustmentSchema,
  mitraConfirmCodSchema,
  adminAssignMitraSchema,
  adminFinalizePriceSchema,
  adminCancelOrderSchema,
  adminManualOrderV2Schema,
};
