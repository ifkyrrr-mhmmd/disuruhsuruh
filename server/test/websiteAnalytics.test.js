import test from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';
import { insertOrder } from '../src/repositories/order.repository.js';
import { createReview } from '../src/repositories/orderReview.repository.js';
import { getAdminAnalytics } from '../src/services/orderAdmin.service.js';

test('Analitik Website menyediakan daftar kosong dan 24 jam tanpa pesanan', async () => {
  const data = await getAdminAnalytics({ from: '2099-01-01' });
  assert.deepEqual(data.payments, []);
  assert.deepEqual(data.trend, []);
  assert.equal(data.by_hour.length, 24);
  assert.equal(data.paid_count, 0);
  assert.equal(data.reviews.average_rating, null);
});

test('Analitik Website menyelaraskan tren WITA, pembayaran, layanan dan rating', async () => {
  const add = async (stamp, fields = {}) => {
    const order = await insertOrder({
      service_type: 'bersih_rumah', status: 'COMPLETED', payment_status: 'PAID',
      initial_estimated_price: 75000, final_price: 80000, ...fields,
    });
    order.created_at = new Date(stamp);
    return order;
  };
  const first = await add('2026-11-30T16:00:00Z');
  await createReview(first, 5, null);
  const next = await add('2026-12-01T16:00:00Z');
  await createReview(next, 1, null);
  await add('2026-12-01T15:59:59Z', { payment_method: 'QRIS_DIGITAL' });
  await add('2026-12-01T15:59:59Z', { status: 'CANCELLED_BY_USER' });
  await add('2026-12-01T15:59:59Z', { service_type: 'antar_barang' });
  const filters = { from: '2026-12-01', to: '2026-12-01', service: 'cleaning_rumah' };
  const data = await getAdminAnalytics(filters);
  assert.equal(data.total_orders, 3);
  assert.equal(data.completed, 2);
  assert.equal(data.paid_count, 2);
  assert.equal(data.revenue, 160000);
  assert.equal(data.reviews.average_rating, 5);
  assert.equal(data.pricing_accuracy.avg_abs_diff_idr, 5000);
  assert.deepEqual(data.trend, [
    { stamp: '2026-12-01 00', count: 1, revenue: 80000 },
    { stamp: '2026-12-01 23', count: 2, revenue: 80000 },
  ]);
  assert.equal(data.by_hour[23].count, 2);
  const cash = await getAdminAnalytics({ ...filters, method: 'COD' });
  assert.deepEqual(cash.payments, [{ method: 'COD', count: 1 }]);
  assert.equal(cash.revenue, 80000);
});
