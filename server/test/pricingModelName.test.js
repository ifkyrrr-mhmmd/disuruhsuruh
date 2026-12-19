import { pricingModelName } from '../src/utils/pricingModelName.js';
import test from 'node:test';
import assert from 'node:assert/strict';

test('Nama model harga tanpa versi untuk respons dan log', () => {
  const fallback = 'ae-antar_barang_motor';
  assert.equal(pricingModelName(undefined, fallback), fallback);
  assert.equal(pricingModelName('ae-antar_barang_motor-v2', fallback), fallback);
  assert.equal(pricingModelName('kurir_v1.2', fallback), 'kurir');
  assert.equal(pricingModelName('kurir-2-layer', fallback), 'kurir-2-layer');
});
