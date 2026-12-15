import { InvariantError } from '../exceptions/index.js';
import { houseCleaningDetailsSchema, shoppingDetailsSchema, tankCleaningDetailsSchema } from '../validators/orderV2.validator.js';
import { predictServicePrice } from './aePricing.service.js';
import { calculateValidatedRoute } from './orderCustomer.service.js';
import { isCleaningService } from './sopPricing.service.js';

export const predictMitraConditions = async (order, actualDetails, shoppingPoint) => {
  let details = actualDetails;
  let distance = Number(order.distance_km) || 0;
  let route = null;

  if (order.service_type === 'titip_beli') {
    const initial = order.dynamic_payload || {};
    const { error, value } = shoppingDetailsSchema.validate({
      ...initial,
      ...actualDetails,
      difficulty_level: actualDetails.difficulty_level,
    });
    if (error) throw new InvariantError(error.details[0].message);
    details = value;

    const changesStore = (details.shopping_location ?? null) !== (initial.shopping_location || null);
    if (!shoppingPoint && (order.pickup_lat == null || order.pickup_lng == null || changesStore)) {
      throw new InvariantError('Pilih titik toko aktual sebelum menghitung ulang tarif.');
    }

    const store = shoppingPoint || { lat: Number(order.pickup_lat), lng: Number(order.pickup_lng), address: order.pickup_address };
    route = await calculateValidatedRoute({
      service_type: 'titip_beli',
      pickup_lat: store.lat,
      pickup_lng: store.lng,
      dropoff_lat: Number(order.dropoff_lat),
      dropoff_lng: Number(order.dropoff_lng),
    });
    distance = route.distance_km;
    details = {
      ...details,
      shopping_lat: store.lat,
      shopping_lng: store.lng,
      shopping_address: store.address ?? null,
      route_distance_km: distance,
      route_is_estimate: route.is_fallback,
    };
  } else if (isCleaningService(order.service_type)) {
    const schema = order.service_type === 'cleaning_tandon' ? tankCleaningDetailsSchema : houseCleaningDetailsSchema;
    const { error, value } = schema.validate({ ...order.dynamic_payload, ...actualDetails }, { stripUnknown: true });
    if (error) throw new InvariantError(error.details[0].message);
    details = value;
  }

  if (order.service_type === 'antar_barang' && order.dynamic_payload?.vehicle_type === 'mobil') {
    details = { ...details, vehicle_type: 'mobil', needs_helper: Boolean(order.dynamic_payload.needs_helper) };
  }

  const prediction = await predictServicePrice({
    service_type: order.service_type,
    distance_km: distance,
    pickup_district: route?.pickup_district ?? order.pickup_district,
    dropoff_district: order.dropoff_district,
    service_details: details,
    order_id: order.id,
    stage: 'reprediction',
  });

  return { prediction, details, distance_km: distance, route_is_estimate: route?.is_fallback ?? false, geometry: route?.geometry ?? null };
};
