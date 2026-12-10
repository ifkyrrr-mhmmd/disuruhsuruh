export const TITIP_BELI_INITIAL_DISTANCE_KM = 3;

export const SAMARINDA_SHOPPING_LOCATIONS = [
  'Alfamidi',
  'Apotek',
  'Indomaret',
  'Mall Lembuswana',
  'Pasar Pagi',
  'Pasar Segiri',
  'Supermarket Hypermart',
  'Toko Bangunan Samarinda',
  'Toko Perlengkapan Rumah',
];

export const HOUSE_CLEANING_RATES = {
  'light cleaning': 60000,
  'general cleaning': 75000,
  'heavy cleaning': 90000,
};

export const TANK_CAPACITY_RATES = {
  '250-500 L': 150000,
  '600-1000 L': 200000,
  '1100-1500 L': 250000,
  '1600-2000 L': 300000,
  '2100-3000 L': 400000,
};

const TANK_CREW_SIZE = 2;
export const isCleaningService = (serviceType) => ['cleaning_rumah', 'bersih_rumah', 'cleaning_tandon'].includes(serviceType);

export const cleaningRequiresSurvey = ({ service_type, distance_km, service_details = {} }) => (
  isCleaningService(service_type) && (Number(distance_km) > 20 || (
    service_type === 'cleaning_tandon' && (
      service_details?.tank_capacity_label === '>3000 L' || service_details?.dirt_level === 'ekstrem'
    )
  ))
);

const roundToUnit = (amount, unit) => Math.round(amount / unit) * unit;

export const isNightInSamarinda = (date = new Date()) => {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    hour12: false,
  }).format(date);
  const hour = Number.parseInt(hourStr, 10) % 24;
  return hour >= 22 || hour < 6 ? 1 : 0;
};

export const calculateCleaningTransport = (distanceKm) => {
  const dist = Math.max(0, Number(distanceKm) || 0);
  if (dist <= 5) return { fee: 20000, requiresSurvey: false };
  if (dist <= 10) return { fee: 30000, requiresSurvey: false };
  if (dist <= 15) return { fee: 40000, requiresSurvey: false };
  if (dist <= 20) return { fee: 50000, requiresSurvey: false };
  return { fee: null, requiresSurvey: true };
};

export const calculateHouseCleaningSop = ({
  distance_km = 0,
  dirt_level = 'general cleaning',
  worker_count = 1,
  duration_hours = 2.0,
}) => {
  const normalizedDirt = String(dirt_level || 'general cleaning').toLowerCase();
  const rate = HOUSE_CLEANING_RATES[normalizedDirt] || HOUSE_CLEANING_RATES['general cleaning'];
  const workers = Math.min(3, Math.max(1, Number(worker_count) || 1));
  const hours = Math.max(2.0, Number(duration_hours) || 2.0);
  const cleaningFee = Math.round(rate * workers * hours);
  const transport = calculateCleaningTransport(distance_km);
  const transportFee = transport.requiresSurvey ? null : transport.fee * workers;
  const total = transportFee === null ? null : cleaningFee + transportFee;

  const warnings = [];
  if (normalizedDirt === 'heavy cleaning') {
    warnings.push('Heavy cleaning mulai Rp90.000/orang/jam; kondisi ekstrem atau kerak berat dapat disesuaikan di lapangan atas persetujuan admin.');
  }
  if (transport.requiresSurvey) {
    warnings.push('Untuk jarak di atas 20 km, admin akan menentukan biaya transport.');
  }

  return {
    service: 'cleaning_rumah',
    architecture: 'SOP Deterministic (Bab 3)',
    model_name: 'sop-cleaning-rumah-bab3',
    layer1_base_price: total,
    layer1_breakdown: {
      cleaning_fee: cleaningFee,
      transport_fee: transportFee,
      transport_rate_per_worker: transport.fee,
      transport_worker_count: workers,
      rate_per_worker_hour: rate,
      worker_count: workers,
      duration_hours: hours,
    },
    layer2_delta_rp: 0,
    layer2_share_pct: 0,
    recommended_price: total,
    requires_survey: transport.requiresSurvey,
    warnings,
    is_fallback: false,
  };
};

export const calculateTankCleaningSop = ({
  distance_km = 0,
  tank_count = 1,
  tank_capacity_label = '600-1000 L',
  dirt_level = 'normal',
}) => {
  const units = Math.max(1, Number(tank_count) || 1);
  const customCapacity = tank_capacity_label === '>3000 L';
  const baseUnitPrice = TANK_CAPACITY_RATES[tank_capacity_label] ?? TANK_CAPACITY_RATES['600-1000 L'];
  const tankFee = customCapacity || dirt_level === 'ekstrem' ? null : baseUnitPrice * units;
  const transport = calculateCleaningTransport(distance_km);
  const transportFee = transport.requiresSurvey ? null : transport.fee * TANK_CREW_SIZE;

  let conditionFee = 0;
  const requiresSurvey = cleaningRequiresSurvey({
    service_type: 'cleaning_tandon', distance_km, service_details: { tank_capacity_label, dirt_level },
  });
  const warnings = [];

  if (customCapacity) {
    warnings.push('Kapasitas tandon > 3.000 L memerlukan survei / penyesuaian tarif oleh admin.');
  }
  if (dirt_level === 'kotor_berat') {
    conditionFee = 50000 * units;
    warnings.push('Kondisi kotor berat dikenakan tambahan Rp50.000 s/d Rp100.000 per unit sesuai kondisi aktual lapangan.');
  } else if (dirt_level === 'ekstrem') {
    conditionFee = null;
    warnings.push('Kondisi ekstrem memerlukan survei / penyesuaian tarif oleh admin.');
  }
  if (transport.requiresSurvey) {
    warnings.push('Jarak > 20 km dari basecamp; biaya transport dapat disesuaikan admin.');
  }

  const total = requiresSurvey ? null : tankFee + conditionFee + transportFee;
  const maximumPrice = !requiresSurvey && dirt_level === 'kotor_berat'
    ? tankFee + 100000 * units + transportFee
    : null;

  return {
    service: 'cleaning_tandon',
    architecture: 'SOP Deterministic (Bab 4)',
    model_name: 'sop-cleaning-tandon-bab4',
    layer1_base_price: total,
    layer1_breakdown: {
      tank_base_fee: tankFee,
      condition_fee: conditionFee,
      transport_fee: transportFee,
      transport_rate_per_worker: transport.fee,
      transport_worker_count: TANK_CREW_SIZE,
      tank_count: units,
      tank_capacity_label,
    },
    layer2_delta_rp: 0,
    layer2_share_pct: 0,
    recommended_price: total,
    maximum_price: maximumPrice,
    requires_survey: requiresSurvey,
    warnings,
    is_fallback: false,
  };
};

export const calculateMotorFallbackSop = ({ distance_km = 0, additional_stops = 0 }) => {
  const dist = Math.max(0, Number(distance_km) || 0);
  const stops = Math.max(0, Number(additional_stops) || 0);
  const extraKm = dist > 3 ? Math.ceil(dist - 3) : 0;
  const distanceFee = extraKm * 2000;
  const stopsFee = stops * 5000;
  const rawTotal = Math.max(15000, 15000 + distanceFee + stopsFee);
  const total = roundToUnit(rawTotal, 500);

  return {
    service: 'antar_barang_motor',
    architecture: 'SOP Layer 1 Fallback (Bab 1)',
    model_name: 'sop-fallback-motor-v2',
    layer1_base_price: total,
    layer1_breakdown: {
      base_tariff: 15000,
      distance_fee: distanceFee,
      additional_stops_fee: stopsFee,
    },
    layer2_delta_rp: 0,
    layer2_share_pct: 0,
    recommended_price: total,
    requires_survey: false,
    warnings: ['Estimasi dihitung dengan tarif standar.'],
    is_fallback: true,
  };
};

export const calculateMobilFallbackSop = ({ distance_km = 0, additional_stops = 0 }) => {
  const dist = Math.max(0, Number(distance_km) || 0);
  const stops = Math.max(0, Number(additional_stops) || 0);
  const extraKm = dist > 3 ? Math.ceil(dist - 3) : 0;
  const distanceFee = extraKm * 10000;
  const stopsFee = stops * 25000;
  const rawTotal = Math.max(175000, 175000 + distanceFee + stopsFee);
  const total = roundToUnit(rawTotal, 1000);

  return {
    service: 'antar_barang_mobil',
    architecture: 'SOP Layer 1 Fallback (Bab 2)',
    model_name: 'sop-fallback-mobil-v2',
    layer1_base_price: total,
    layer1_breakdown: {
      base_tariff: 175000,
      distance_fee: distanceFee,
      additional_stops_fee: stopsFee,
    },
    layer2_delta_rp: 0,
    layer2_share_pct: 0,
    recommended_price: total,
    requires_survey: false,
    warnings: ['Estimasi dihitung dengan tarif standar pickup.'],
    is_fallback: true,
  };
};

export const calculateTitipBeliFallbackSop = ({
  distance_km = 0,
  difficulty_item = 'sederhana',
  store_count = 1,
}) => {
  const dist = Math.max(0, Number(distance_km) || 0);
  const stores = Math.max(1, Number(store_count) || 1);
  const extraKm = dist > 3 ? Math.ceil(dist - 3) : 0;
  const distanceFee = extraKm * 2000;
  const layer1 = 15000 + distanceFee;

  let serviceFee = 5000;
  if (stores > 1 || difficulty_item === 'sulit/khusus') serviceFee = 15000;
  else if (difficulty_item === 'sedang/banyak') serviceFee = 10000;

  const total = roundToUnit(Math.max(20000, layer1 + serviceFee), 500);

  return {
    service: 'titip_beli',
    architecture: 'SOP Layer 1 Fallback (Bab 1.3)',
    model_name: 'sop-fallback-titip-beli-v2',
    layer1_base_price: layer1,
    layer1_breakdown: {
      base_tariff: 15000,
      distance_fee: distanceFee,
    },
    layer2_delta_rp: serviceFee,
    layer2_share_pct: Math.round((serviceFee / total) * 10000) / 100,
    recommended_price: total,
    requires_survey: false,
    warnings: ['Estimasi dihitung dengan tarif standar.'],
    is_fallback: true,
  };
};

export default {
  SAMARINDA_SHOPPING_LOCATIONS,
  HOUSE_CLEANING_RATES,
  TANK_CAPACITY_RATES,
  isNightInSamarinda,
  calculateCleaningTransport,
  calculateHouseCleaningSop,
  calculateTankCleaningSop,
  calculateMotorFallbackSop,
  calculateMobilFallbackSop,
  calculateTitipBeliFallbackSop,
};
