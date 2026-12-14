// Shared with the browser so assignment previews and the invoice use identical rates.
export const HOUSE_CLEANING_RATES = {
  'light cleaning': 60000,
  'general cleaning': 75000,
  'heavy cleaning': 90000,
};

export const calculateCleaningTransport = (distanceKm) => {
  const dist = Math.max(0, Number(distanceKm) || 0);
  return { fee: 15000 + Math.ceil(Math.max(0, dist - 3)) * 2000, requiresSurvey: false };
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
  const transportFee = transport.fee * workers;
  const total = cleaningFee + transportFee;

  const warnings = [];
  if (normalizedDirt === 'heavy cleaning') {
    warnings.push('Heavy cleaning mulai Rp90.000/orang/jam; kondisi ekstrem atau kerak berat dapat disesuaikan di lapangan atas persetujuan admin.');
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
    requires_survey: false,
    warnings,
    is_fallback: false,
  };
};
