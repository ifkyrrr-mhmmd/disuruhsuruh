import { pricingModelName } from '../utils/pricingModelName.js';
import { LIFT_RATE } from '../utils/pickupTariff.js';
import axios from 'axios';
import aiLogRepository from '../repositories/aiLog.repository.js';
import {
  isNightInSamarinda,
  calculateHouseCleaningSop,
  calculateTankCleaningSop,
  calculateMotorFallbackSop,
  calculateMobilFallbackSop,
  calculateTitipBeliFallbackSop,
} from './sopPricing.service.js';

const getPredictBaseUrl = () => {
  const configured = process.env.AE_PREDICT_BASE_URL || '';
  if (configured) return configured.replace(/\/$/, '');
  return 'https://dzakyay.pythonanywhere.com/api/v1';
};

const getPredictTimeout = () => {
  const raw = Number(process.env.AE_PREDICT_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 500 ? raw : 5000;
};

const mapUrgencyForAe = (vehicleType, urgencyLevel) => {
  const norm = String(urgencyLevel || 'normal').toLowerCase();
  if (norm === 'urgent') return 'urgent';
  return vehicleType === 'motor' ? 'reguler' : 'normal';
};

const deriveTitipBeliDifficultyLevel = (storeCount, difficultyItem) => {
  if (Number(storeCount) > 1 || difficultyItem === 'sulit/khusus') return 'kompleks';
  return 'sederhana';
};

const callAePredictEndpoint = async (serviceKey, payload) => {
  const url = `${getPredictBaseUrl()}/predict/${serviceKey}`;
  const timeout = getPredictTimeout();
  const response = await axios.post(url, payload, {
    timeout: serviceKey === 'titip_beli' ? Math.min(5000, Math.max(3000, timeout)) : timeout,
    headers: { 'Content-Type': 'application/json' },
  });

  const body = response.data?.data && typeof response.data.data.recommended_price === 'number'
    ? response.data.data
    : response.data;

  const price = Number(body?.recommended_price);
  if (!Number.isFinite(price) || price < 0 || price > 100000000) {
    throw new Error('Nilai recommended_price dari layanan AI tidak valid.');
  }

  if (serviceKey === 'titip_beli') {
    const { layer1_base_price: base, layer2_delta_rp: fee, recommended_price: total } = body;
    if (![base, fee, total].every((value) => Number.isInteger(value) && value >= 0 && value <= 100000000)
      || Math.abs(base + fee - total) > 250) {
      throw new Error('Rincian estimasi Titip Beli dari layanan AI tidak valid.');
    }
  }

  return {
    service: body.service || serviceKey,
    architecture: body.architecture || '2-Layer Additive Bounded',
    model_name: pricingModelName(body.model_name, `ae-${serviceKey}`),
    layer1_base_price: Number(body.layer1_base_price) || price,
    layer1_breakdown: body.layer1_breakdown || {},
    layer2_delta_rp: Number(body.layer2_delta_rp) || 0,
    layer2_share_pct: Number(body.layer2_share_pct) || 0,
    recommended_price: Math.round(price),
    requires_survey: false,
    warnings: Array.isArray(body.warnings) ? body.warnings.map(String) : [],
    is_fallback: false,
  };
};

export const predictServicePrice = async ({
  service_type,
  distance_km = 0,
  pickup_district = 'Samarinda Kota',
  dropoff_district = 'Samarinda Kota',
  service_details = {},
  order_id = null,
  stage = 'estimate_preview',
  custom_price = 0,
  skip_remote_ai = false,
}) => {
  const startTime = Date.now();
  const dist = Math.max(0, Number(distance_km) || 0);

  if (service_type === 'cleaning_rumah' || service_type === 'bersih_rumah') {
    const result = calculateHouseCleaningSop({
      distance_km: dist,
      dirt_level: service_details.dirt_level,
      worker_count: service_details.worker_count,
      duration_hours: service_details.duration_hours,
    });
    const latency = Date.now() - startTime;
    await aiLogRepository.insertAiLog({
      order_id,
      stage,
      model_name: result.model_name,
      input_payload: { distance_km: dist, dropoff_district, ...service_details },
      recommended_price: result.recommended_price,
      breakdown: { layer1_breakdown: result.layer1_breakdown, layer2_delta_rp: 0, warnings: result.warnings },
      is_fallback: false,
      latency_ms: latency,
    }).catch(() => {});
    return result;
  }

  if (service_type === 'cleaning_tandon') {
    const result = calculateTankCleaningSop({
      distance_km: dist,
      tank_count: service_details.tank_count,
      tank_capacity_label: service_details.tank_capacity_label,
      dirt_level: service_details.dirt_level,
    });
    const latency = Date.now() - startTime;
    await aiLogRepository.insertAiLog({
      order_id,
      stage,
      model_name: result.model_name,
      input_payload: { distance_km: dist, dropoff_district, ...service_details },
      recommended_price: result.recommended_price,
      breakdown: { layer1_breakdown: result.layer1_breakdown, layer2_delta_rp: 0, warnings: result.warnings },
      is_fallback: false,
      latency_ms: latency,
    }).catch(() => {});
    return result;
  }

  if (service_type === 'layanan_lainnya') {
    const manualAmount = Math.max(0, Math.round(Number(custom_price) || 0));
    return {
      service: 'layanan_lainnya',
      architecture: 'Manual Agreement',
      model_name: 'manual-admin',
      layer1_base_price: manualAmount,
      layer1_breakdown: { custom_service_fee: manualAmount },
      layer2_delta_rp: 0,
      layer2_share_pct: 0,
      recommended_price: manualAmount,
      requires_survey: false,
      warnings: [],
      is_fallback: false,
    };
  }

  let serviceKey;
  let aePayload;
  let fallbackFn;

  if (service_type === 'antar_barang') {
    const vehicleType = service_details.vehicle_type === 'mobil' ? 'mobil' : 'motor';
    serviceKey = vehicleType === 'mobil' ? 'antar_barang_mobil' : 'antar_barang_motor';
    const isNight = service_details.is_night_order !== undefined
      ? (service_details.is_night_order ? 1 : 0)
      : isNightInSamarinda();

    aePayload = {
      pickup_location: pickup_district || 'Samarinda Kota',
      delivery_location: dropoff_district || 'Samarinda Kota',
      distance_km: dist,
      additional_stops: Math.max(0, Number(service_details.additional_stops) || 0),
      urgency_level: mapUrgencyForAe(vehicleType, service_details.urgency_level),
      item_condition: service_details.item_condition === 'heavy' ? 'heavy' : 'standard',
      is_night_order: isNight,
    };
    fallbackFn = () => (vehicleType === 'mobil'
      ? calculateMobilFallbackSop(aePayload)
      : calculateMotorFallbackSop(aePayload));
  } else if (service_type === 'titip_beli') {
    serviceKey = 'titip_beli';
    const storeCount = Math.max(1, Number(service_details.store_count) || 1);
    const difficultyItem = service_details.difficulty_item || 'sederhana';
    aePayload = {
      shopping_location: service_details.shopping_location?.trim() || null,
      item_count: Math.max(1, Number(service_details.item_count) || 1),
      store_count: storeCount,
      difficulty_item: difficultyItem,
      difficulty_level: service_details.difficulty_level || deriveTitipBeliDifficultyLevel(storeCount, difficultyItem),
      distance_km: dist,
    };
    fallbackFn = () => calculateTitipBeliFallbackSop(aePayload);
  } else {
    throw new Error(`Tipe layanan tidak dikenal: ${service_type}`);
  }

  let result;
  if (skip_remote_ai || process.env.NODE_ENV === 'test') {
    result = fallbackFn();
  } else {
    try {
      result = await callAePredictEndpoint(serviceKey, aePayload);
    } catch {
      result = fallbackFn();
    }
  }

  if (serviceKey === 'antar_barang_mobil' && service_details.needs_helper) {
    result.helper_fee = LIFT_RATE;
    result.recommended_price += LIFT_RATE;
  }

  const latency = Date.now() - startTime;
  if (process.env.NODE_ENV !== 'test') {
    console.log(
      `[AE PREDICT] service=${serviceKey} | stage=${stage} | layer1=${result.layer1_base_price} | delta=${result.layer2_delta_rp} | total=${result.recommended_price} | fallback=${result.is_fallback} | ${latency}ms`
    );
  }
  await aiLogRepository.insertAiLog({
    order_id,
    stage,
    model_name: result.model_name,
    input_payload: aePayload,
    recommended_price: result.recommended_price,
    breakdown: {
      helper_fee: result.helper_fee,
      layer1_base_price: result.layer1_base_price,
      layer1_breakdown: result.layer1_breakdown,
      layer2_delta_rp: result.layer2_delta_rp,
      layer2_share_pct: result.layer2_share_pct,
      warnings: result.warnings,
    },
    is_fallback: result.is_fallback,
    latency_ms: latency,
  }).catch(() => {});

  return result;
};

export default { predictServicePrice };
