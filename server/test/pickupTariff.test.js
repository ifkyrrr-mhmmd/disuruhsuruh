import test from 'node:test';
import assert from 'node:assert/strict';
import { pickupExtras } from '../src/utils/pickupTariff.js';
import { predictServicePrice } from '../src/services/aePricing.service.js';

test('SOP 2.3: minimum satu jam dan tambahan setengah jam per orang', () => {
  assert.equal(pickupExtras({}).total, 0);
  assert.equal(pickupExtras({ helpers: 1, helperHours: 0.5 }).total, 60000);
  assert.deepEqual(pickupExtras({ helpers: 2, helperHours: 1.5, driverHours: 1, waitBlocks: 1 }),
    { helper: 180000, driver: 60000, waiting: 25000, total: 265000 });
});

test('Biaya awal helper ditambahkan sekali, hanya pickup', async () => {
  const price = async (vehicle_type, needs_helper) => (await predictServicePrice({
    service_type: 'antar_barang', distance_km: 3, skip_remote_ai: true,
    service_details: { vehicle_type, needs_helper },
  })).recommended_price;
  assert.equal(await price('motor', true), 15000);
  assert.equal(await price('mobil', false), 175000);
  assert.equal(await price('mobil', true), 235000);
});
