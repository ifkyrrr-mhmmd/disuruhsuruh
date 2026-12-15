import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNightInSamarinda,
  calculateCleaningTransport,
  customerCleaningPlan,
  calculateHouseCleaningSop,
  calculateTankCleaningSop,
  calculateMotorFallbackSop,
  calculateMobilFallbackSop,
  calculateTitipBeliFallbackSop,
} from '../src/services/sopPricing.service.js';

test('Paket pelanggan menentukan estimasi awal meski klien mengirim jumlah petugas dan waktu', () => {
  for (const [dirt_level, count, total] of [
    ['light cleaning', 1, 75000], ['general cleaning', 2, 330000], ['heavy cleaning', 3, 585000],
  ]) {
    const plan = customerCleaningPlan({ dirt_level, duration_hours: 11, worker_count: 2, cleaning_notes: 'Tangga' });
    assert.equal(plan.worker_count, count);
    assert.equal(plan.duration_hours, count === 1 ? 1 : 2);
    assert.equal(plan.cleaning_notes, 'Tangga');
    assert.equal(calculateHouseCleaningSop({ ...plan, distance_km: 3 }).recommended_price, total);
  }
});

test('Master SOP Bab 1: Tarif Motor 0-3 km, >3 km, dan tambahan stop', () => {
  assert.equal(calculateMotorFallbackSop({ distance_km: 2.4 }).recommended_price, 15000);
  assert.equal(calculateMotorFallbackSop({ distance_km: 4 }).recommended_price, 17000);
  assert.equal(calculateMotorFallbackSop({ distance_km: 10 }).recommended_price, 29000);
  assert.equal(calculateMotorFallbackSop({ distance_km: 5, additional_stops: 2 }).recommended_price, 29000);
});

test('Master SOP Bab 2: Tarif Pickup / Mobil 0-3 km, >3 km, dan tambahan stop', () => {
  assert.equal(calculateMobilFallbackSop({ distance_km: 3 }).recommended_price, 175000);
  assert.equal(calculateMobilFallbackSop({ distance_km: 5 }).recommended_price, 195000);
  assert.equal(calculateMobilFallbackSop({ distance_km: 15 }).recommended_price, 295000);
  assert.equal(calculateMobilFallbackSop({ distance_km: 4, additional_stops: 1 }).recommended_price, 210000);
});

test('Master SOP Bab 1.3: Tarif Titip Beli ongkir motor + fee jasa', () => {
  const simple = calculateTitipBeliFallbackSop({ distance_km: 2, difficulty_item: 'sederhana', store_count: 1 });
  assert.equal(simple.layer1_base_price, 15000);
  assert.equal(simple.layer2_delta_rp, 5000);
  assert.equal(simple.recommended_price, 20000);

  const medium = calculateTitipBeliFallbackSop({ distance_km: 5, difficulty_item: 'sedang/banyak', store_count: 1 });
  assert.equal(medium.layer1_base_price, 19000);
  assert.equal(medium.layer2_delta_rp, 10000);
  assert.equal(medium.recommended_price, 29000);

  const complex = calculateTitipBeliFallbackSop({ distance_km: 3, difficulty_item: 'sederhana', store_count: 2 });
  assert.equal(complex.layer2_delta_rp, 15000);
  assert.equal(complex.recommended_price, 30000);
});

test('Master SOP Bab 3: Tarif Cleaning Rumah + transport motor dari basecamp', () => {
  for (const [km, fee] of [[0,15000],[3,15000],[3.1,17000],[5,19000],[7.2,25000],[20,49000],[20.1,51000]]) {
    assert.deepEqual(calculateCleaningTransport(km), { fee, requiresSurvey: false });
  }

  const light = calculateHouseCleaningSop({
    distance_km: 3,
    dirt_level: 'light cleaning',
    worker_count: 1,
    duration_hours: 1,
  });
  assert.equal(light.layer1_breakdown.duration_hours, 1);
  assert.equal(light.layer1_breakdown.cleaning_fee, 60000);
  assert.equal(light.layer1_breakdown.transport_fee, 15000);
  assert.equal(light.recommended_price, 75000);
  assert.equal(light.requires_survey, false);

  const general = calculateHouseCleaningSop({
    distance_km: 8,
    dirt_level: 'general cleaning',
    worker_count: 2,
    duration_hours: 3,
  });
  assert.equal(general.recommended_price, 500000);
  assert.equal(general.layer1_breakdown.transport_fee, 50000);

  const lightTwoWorkers = calculateHouseCleaningSop({
    distance_km: 4, dirt_level: 'light cleaning', worker_count: 2, duration_hours: 2,
  });
  assert.equal(lightTwoWorkers.recommended_price, 274000);

  const heavyThreeWorkers = calculateHouseCleaningSop({
    distance_km: 16, dirt_level: 'heavy cleaning', worker_count: 3, duration_hours: 2,
  });
  assert.equal(heavyThreeWorkers.recommended_price, 663000);

  const heavyFar = calculateHouseCleaningSop({
    distance_km: 22,
    dirt_level: 'heavy cleaning',
    worker_count: 1,
    duration_hours: 2,
  });
  assert.equal(heavyFar.requires_survey, false);
  assert.equal(heavyFar.recommended_price, 233000);

});

test('Master SOP Bab 4: Tarif Cleaning Tandon berdasarkan kapasitas, kondisi, dan survei', () => {
  const normal = calculateTankCleaningSop({
    distance_km: 4,
    tank_count: 1,
    tank_capacity_label: '250-500 L',
    dirt_level: 'normal',
  });
  assert.equal(normal.recommended_price, 184000);
  assert.equal(normal.layer1_breakdown.transport_worker_count, 2);
  assert.equal(normal.requires_survey, false);

  const heavyTwoTanks = calculateTankCleaningSop({
    distance_km: 9,
    tank_count: 2,
    tank_capacity_label: '1100-1500 L',
    dirt_level: 'kotor_berat',
  });
  assert.equal(heavyTwoTanks.layer1_breakdown.tank_base_fee, 500000);
  assert.equal(heavyTwoTanks.layer1_breakdown.condition_fee, 100000);
  assert.equal(heavyTwoTanks.layer1_breakdown.transport_fee, 54000);
  assert.equal(heavyTwoTanks.recommended_price, 654000);
  assert.equal(heavyTwoTanks.maximum_price, 754000);

  const extreme = calculateTankCleaningSop({
    distance_km: 4,
    tank_count: 1,
    tank_capacity_label: '600-1000 L',
    dirt_level: 'ekstrem',
  });
  assert.equal(extreme.requires_survey, true);
  assert.equal(extreme.recommended_price, null);
  assert.ok(extreme.warnings.some((w) => w.includes('ekstrem')));

  const huge = calculateTankCleaningSop({
    distance_km: 4,
    tank_count: 1,
    tank_capacity_label: '>3000 L',
    dirt_level: 'normal',
  });
  assert.equal(huge.requires_survey, true);
  assert.equal(huge.recommended_price, null);
});

test('Deteksi jam malam WITA (Asia/Makassar 22:00 - 06:00) akurat lintas UTC', () => {
  // 07:00 UTC = 15:00 WITA (siang)
  assert.equal(isNightInSamarinda(new Date('2026-12-07T07:00:00Z')), 0);
  // 14:30 UTC = 22:30 WITA (malam)
  assert.equal(isNightInSamarinda(new Date('2026-12-07T14:30:00Z')), 1);
  // 16:15 UTC = 00:15 WITA (tengah malam)
  assert.equal(isNightInSamarinda(new Date('2026-12-07T16:15:00Z')), 1);
  // 21:59 UTC = 05:59 WITA (menjelang subuh)
  assert.equal(isNightInSamarinda(new Date('2026-12-07T21:59:00Z')), 1);
  // 22:00 UTC = 06:00 WITA (pagi)
  assert.equal(isNightInSamarinda(new Date('2026-12-07T22:00:00Z')), 0);
});
