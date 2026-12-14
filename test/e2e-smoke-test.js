import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createTrackingWaLink } from '../server/src/utils/whatsapp.js';

// Aktifkan penyimpanan sementara sebelum aplikasi membaca konfigurasi database.
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'npg_xxxx',
  JWT_ACCESS_SECRET: randomUUID(),
  JWT_REFRESH_SECRET: randomUUID(),
  REFUND_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  PAYMENT_MOCK_ENABLED: 'true',
  MIDTRANS_SERVER_KEY: 'SB-Mid-server-xxxx',
  MIDTRANS_IS_PRODUCTION: 'false',
});

const { pool } = await import('../server/src/db/connection.js');
assert.equal(pool, null, 'Smoke test hanya boleh berjalan di memori.');
const { default: app } = await import('../server/src/app.js');
const { createUser } = await import('../server/src/services/user.service.js');

const customer = {
  service_type: 'titip_beli', customer_name: 'Faris Pratama', customer_phone: '081254329876',
  pickup_address: 'Pasar Segiri Samarinda', dropoff_address: 'Jl. Juanda No. 12 Samarinda',
};

let server, model, baseUrl, admin, predictionRequest;

async function api(method, path, { token, body, status = 200 } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(baseUrl + path, {
    method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
  });
  const json = await res.json();
  assert.equal(res.status, status, `${method} ${path} HTTP ${res.status} - ${json.message || ''}`);
  return json.data;
}

test.before(async () => {
  // Layanan tiruan lokal membuat tes tidak bergantung pada koneksi ke Render.
  model = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/pricing/predict') return res.end(JSON.stringify({ predicted_duration_minutes: 20 }));
    if (req.method !== 'POST' || req.url !== '/predict') return res.writeHead(404).end();
    let body = '';
    for await (const chunk of req) body += chunk;
    predictionRequest = JSON.parse(body);
    res.end(JSON.stringify({
      sentiment: 'positive', label: 1, confidence: 0.94,
      probabilities: { positive: 0.94, negative: 0.06 },
      needs_manual_review: false, model_version: 'smoke-test', latency_ms: 2,
    }));
  }).listen(0, '127.0.0.1');
  await once(model, 'listening');
  process.env.SENTIMENT_API_URL = `http://127.0.0.1:${model.address().port}`;
  process.env.AI_SERVICE_URL = process.env.SENTIMENT_API_URL + '/pricing';

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  const credentials = { username: 'superadmin', password: randomUUID() };
  await createUser({ ...credentials, name: 'Admin Uji', role: 'ADMIN', phone: '081200000001' });
  const session = await api('POST', '/auth/login', { body: { ...credentials, portal: 'admin' } });
  admin = session.access_token;
  assert.ok(admin);
});

test.after(() => {
  server?.close();
  model?.close();
});

test('API v2 merespons dan menghitung ongkir motor sesuai SOP', async () => {
  const health = await fetch(baseUrl + '/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, 'ok');
  const price = await api('POST', '/pricing/estimate', {
    body: { service_type: 'antar_barang', distance_km: 4.5, service_details: { vehicle_type: 'motor' } },
  });
  assert.equal(price.layer1_breakdown.base_tariff, 15000);
  assert.equal(price.recommended_price, 19000);
});

test('Titip Beli v2 dari pemesanan sampai pembayaran COD, rating dan sentimen admin', async () => {
  const credentials = { username: 'mitrauji', password: randomUUID() };
  const { user } = await api('POST', '/admin/users', {
    token: admin, status: 201,
    body: { ...credentials, role: 'MITRA', name: 'Mitra Uji', phone: '081200000002' },
  });
  const { access_token: mitra } = await api('POST', '/auth/login', { body: { ...credentials, portal: 'mitra' } });
  assert.ok(mitra);
  const details = { shopping_location: 'Pasar Segiri', item_count: 2, shopping_list: 'Telur dan cabai' };
  const order = await api('POST', '/orders', {
    status: 201, body: {
      ...customer, pickup_lat: -0.4948, pickup_lng: 117.1492, dropoff_lat: -0.483, dropoff_lng: 117.136,
      preferred_payment_method: 'COD', service_details: details,
    },
  });
  assert.equal(order.status, 'PENDING_REVIEW');
  const tracking = `/orders/${order.nano_id}`;
  const adminOrder = `/admin/orders/${order.id}`;
  const mitraOrder = `/mitra/orders/${order.id}`;
  const publicOrder = await api('GET', tracking);
  assert.equal(publicOrder.customer_name_masked, 'Faris P.');
  assert.equal(publicOrder.customer_phone_masked, '0812****9876');
  const { whatsapp } = await api('GET', '/contact');
  assert.equal(whatsapp, '081200000001');
  const wa = new URL(createTrackingWaLink(whatsapp, order.nano_id));
  assert.equal(wa.origin + wa.pathname, 'https://wa.me/62' + whatsapp.slice(1));
  assert.ok(wa.searchParams.get('text').includes(order.nano_id));

  const pending = await api('GET', '/admin/orders?status=PENDING_REVIEW', { token: admin });
  assert.equal(pending.orders.find((o) => o.nano_id === order.nano_id)?.id, order.id);
  const assigned = await api('PATCH', adminOrder + '/assign', {
    token: admin, body: { mitra_id: user.id, expected_status: 'PENDING_REVIEW' },
  });
  assert.equal(assigned.status, 'MITRA_ASSIGNED');
  const started = await api('PATCH', mitraOrder + '/start', {
    token: mitra, body: { expected_status: assigned.status },
  });
  assert.equal(started.status, 'IN_PROGRESS');
  const adjustment = await api('POST', mitraOrder + '/submit-adjustment', {
    token: mitra, body: {
      expected_status: started.status, actual_details: { ...details, store_count: 2 },
      items_reimbursement_amount: 45000, mitra_adjustment_notes: 'Belanja di dua toko.',
    },
  });
  assert.equal(adjustment.order.status, 'AWAITING_FINAL_PRICE');
  const bill = await api('PATCH', adminOrder + '/finalize-price', {
    token: admin, body: { decision: 'override', final_price: 65000, price_override_reason: 'Tambahan lokasi toko' },
  });
  assert.equal(bill.order.status, 'AWAITING_PAYMENT');
  assert.equal(bill.payment.amount, 110000);
  const { pricing } = await api('GET', tracking);
  assert.equal(pricing.final_price, 65000);
  assert.equal(pricing.items_reimbursement_amount, 45000);
  assert.equal(pricing.total_payable, bill.payment.amount);
  const paid = await api('POST', mitraOrder + '/confirm-cod', {
    token: mitra, body: { expected_status: bill.order.status, expected_amount: bill.payment.amount },
  });
  assert.equal(paid.order.status, 'COMPLETED');
  assert.equal(paid.order.payment_status, 'PAID');

  const text = 'Barang sesuai dan pengantaran cepat.';
  await api('POST', tracking + '/review', { status: 201, body: { rating: 5, text } });
  const deadline = Date.now() + 5000;
  let detail = await api('GET', adminOrder, { token: admin });
  while (!detail.review?.analysis && Date.now() < deadline) {
    await delay(100);
    detail = await api('GET', adminOrder, { token: admin });
  }
  assert.deepEqual(predictionRequest, { text, service_category: 'titip_beli', order_id: order.id });
  assert.equal(detail.review.analysis?.sentiment, 'positive');
  const { orders } = await api('GET', '/admin/orders?status=COMPLETED', { token: admin });
  assert.equal(orders.find((o) => o.id === order.id)?.review.sentiment, 'positive');
  const { reviews } = await api('GET', '/admin/analytics', { token: admin });
  assert.equal(reviews.positive, 1);
  const rated = await api('GET', tracking);
  assert.equal(rated.rating, 5);
  assert.equal(rated.review, undefined);
});

test('QRIS simulasi, refund penuh dan ekspor CSV pada rute lama', async () => {
  // Dalam mode memori, rute refund dan CSV memakai penyimpanan pesanan lama yang terpisah.
  const order = await api('POST', '/admin/orders', {
    token: admin, status: 201,
    body: { ...customer, initial_status: 'PENDING_REVIEW', payment_method: 'QRIS_DIGITAL', distance_km: 3.5 },
  });
  const approved = await api('PATCH', `/admin/orders/${order.id}/approve`, {
    token: admin, body: { final_price: 65000, price_override_reason: 'Penyesuaian biaya parkir' },
  });
  assert.equal(approved.status, 'AWAITING_PAYMENT');
  assert.ok(approved.qris_qr_url);
  const payment = await api('POST', '/payments/notification', {
    body: { order_id: order.nano_id, transaction_status: 'settlement', gross_amount: 65000, is_test_mock: true },
  });
  assert.equal(payment.payment_status, 'PAID');
  const refund = await api('POST', `/orders/${order.nano_id}/refund-request`, {
    status: 201, body: { bank_name: 'Bank Uji', account_number: '1234567890', account_holder_name: customer.customer_name },
  });
  assert.equal(refund.refund_amount, 65000);
  const completed = await api('PATCH', `/admin/refunds/${refund.id}/complete`, {
    token: admin, body: { transfer_receipt_url: 'https://example.com/bukti-uji.jpg' },
  });
  assert.equal(completed.is_completed, true);
  const csv = await fetch(baseUrl + '/admin/export', { headers: { Authorization: 'Bearer ' + admin } });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /^text\/csv/);
  const rows = (await csv.text()).split(/\r?\n/);
  assert.ok(rows[0].includes('NanoID'));
  assert.ok(rows.some((row) => row.includes(order.nano_id) && row.includes('REFUNDED')));
});
