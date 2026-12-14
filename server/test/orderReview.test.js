import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import express from 'express';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'npg_xxxx';
process.env.JWT_ACCESS_SECRET = randomUUID();
process.env.JWT_REFRESH_SECRET = randomUUID();
process.env.SENTIMENT_TIMEOUT_MS = '500';

const { default: app } = await import('../src/app.js');
const { createUser } = await import('../src/services/user.service.js');
const { findById } = await import('../src/repositories/user.repository.js');
const { upsertDetail } = await import('../src/repositories/orderDetail.repository.js');
const { insertOrderV2 } = await import('../src/repositories/orderV2.repository.js');
const { createReview, findReview, listPendingReviewIds } = await import('../src/repositories/orderReview.repository.js');
const { resumePendingReviews } = await import('../src/services/orderReview.service.js');
const phone = '081200000099';
const positive = {
  sentiment: 'positive', label: 1, confidence: 0.94, probabilities: { positive: 0.94, negative: 0.06 },
  needs_manual_review: false, model_version: 'test-v1', latency_ms: 12,
};
const requests = [];
let server, classifier, admin, mitra, adminId, mitraId, prediction;

const api = async (path, token, body) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1${path}`, {
    method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body),
  });
  return { ...(await response.json()).data, status: response.status };
};
const order = (fields = {}) => insertOrderV2({
  nano_id: 'ds_' + randomUUID().slice(0, 12), service_type: 'antar_barang', status: 'COMPLETED',
  customer_phone: phone, mitra_id: mitraId, payment_status: 'PAID', ...fields,
});
const rate = (o, fields) => api(`/orders/${o.nano_id}/review`, null, fields);

const waitFor = async (check) => {
  const until = Date.now() + 5000;
  while (!(await check())) {
    if (Date.now() >= until) assert.fail('Batas waktu menunggu analisis uji terlampaui.');
    await delay(10);
  }
};

test.before(async () => {
  const mock = express();
  mock.use(express.json());
  mock.post('/predict', (req, res) => {
    requests.push(req.body);
    if (typeof prediction === 'function') return prediction(res);
    if (prediction === 'timeout') return;
    if (!prediction) return res.sendStatus(503);
    res.json(prediction);
  });
  classifier = mock.listen(0, '127.0.0.1');
  await once(classifier, 'listening');
  process.env.SENTIMENT_API_URL = `http://127.0.0.1:${classifier.address().port}`;
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const login = async (portal, number) => {
    const credentials = { username: portal + 'test', password: randomUUID() };
    const user = await createUser({ ...credentials, role: portal.toUpperCase(), name: 'Akun Uji', phone: number });
    const { access_token } = await api('/auth/login', null, { ...credentials, portal });
    assert.ok(access_token);
    return [user.id, access_token];
  };
  [adminId, admin] = await login('admin', '081200000001');
  [mitraId, mitra] = await login('mitra', '081200000002');
});

test.after(() => {
  classifier?.close();
  server?.close();
});

test('Rating ditolak sebelum selesai, saat dibatalkan, atau input tidak valid', async () => {
  for (const status of ['IN_PROGRESS', 'AWAITING_PAYMENT', 'CANCELLED_BY_USER', 'REFUNDED']) {
    assert.equal((await rate(await order({ status }), { rating: 5 })).status, 409);
  }
  const o = await order();
  for (const rating of [0, 6, 3.5, '5', null]) {
    assert.equal((await rate(o, { rating })).status, 400);
  }
  assert.equal((await rate(o, { rating: 4, text: 'x'.repeat(501) })).status, 400);
  assert.equal((await rate({ nano_id: 'ds_notfound' }, { rating: 4 })).status, 404);
  assert.equal(requests.length, 0);
});

test('Satu rating tanpa nomor WA per resi, hanya Admin bisa membaca ulasan, rata-rata Mitra dan analitik sesuai', async () => {
  prediction = positive;
  const o = await order();
  const body = { rating: 5, text: '  Tepat waktu!  ', sentiment: 'negative' };
  const results = await Promise.all([rate(o, body), rate(o, body)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  await waitFor(async () => (await findReview(o.id))?.analysis);
  assert.deepEqual(requests, [{ text: 'Tepat waktu!', service_category: 'antar_barang_motor', order_id: o.id }]);
  const tracking = await api(`/orders/${o.nano_id}`);
  assert.equal(tracking.rating, 5);
  assert.doesNotMatch(JSON.stringify(tracking), /Tepat waktu|confidence|sentiment/);

  const detail = `/admin/orders/${o.id}`;
  assert.equal((await api(detail)).status, 401);
  assert.equal((await api(detail, mitra)).status, 403);
  const { review } = await api(detail, admin);
  assert.equal(review.review_text, 'Tepat waktu!');
  assert.deepEqual(review.analysis, positive);
  const list = await api('/admin/orders?status=COMPLETED', admin);
  assert.equal(list.orders.find((r) => r.id === o.id).review.rating, 5);
  assert.equal(list.orders.find((r) => r.id === o.id).review.sentiment, 'positive');
  assert.doesNotMatch(JSON.stringify(list), /Tepat waktu/);

  const second = await order({ service_type: 'titip_beli' });
  assert.equal((await rate(second, { rating: 2, text: ' --- … ' })).status, 201);
  assert.equal(requests.length, 1);
  const { users } = await api('/admin/users', admin);
  assert.equal(users.find((u) => u.id === mitraId).rating, 3.5);
  assert.equal((await api('/mitra/profile-stats', admin)).status, 403);
  const profile = await api('/mitra/profile-stats', mitra);
  assert.equal(profile.rating, 3.5);
  assert.ok(profile.completed >= 2);
  assert.equal(users.find((u) => u.id === adminId).rating, undefined);
  const { reviews } = await api('/admin/analytics', admin);
  assert.deepEqual(reviews, {
    count: 2, positive: 1, negative: 0, stars_only: 1, pending: 0, needs_manual_review: 0, average_rating: 3.5,
  });
});

test('Kegagalan API, timeout dan respons rusak tidak menghapus rating. Admin dapat mencoba lagi', async () => {
  const o = await order({ dynamic_payload: { vehicle_type: 'mobil' } });
  const detail = `/admin/orders/${o.id}`;
  const retry = detail + '/review/analyze';
  prediction = null;
  assert.equal((await rate(o, { rating: 1, text: 'Sangat terlambat' })).status, 201);
  await waitFor(() => requests.at(-1)?.order_id === o.id);
  assert.equal(requests.at(-1).service_category, 'antar_barang_mobil');
  assert.equal((await api(detail, admin)).review.analysis, null);
  assert.equal((await api('/admin/analytics', admin)).reviews.pending, 1);
  assert.equal((await api(retry, mitra, {})).status, 403);
  for (const failure of ['timeout', { ...positive, confidence: 2 }]) {
    prediction = failure;
    assert.equal((await api(retry, admin, {})).status, 503);
  }
  prediction = { ...positive, sentiment: 'negative', label: 0, needs_manual_review: true,
    probabilities: { negative: 0.94, positive: 0.06 } };
  assert.equal((await api(retry, admin, {})).status, 200);
  const { review } = await api(detail, admin);
  assert.equal(review.rating, 1);
  assert.deepEqual(review.analysis, prediction);
  const { reviews } = await api('/admin/analytics', admin);
  assert.equal(reviews.pending, 0);
  assert.equal(reviews.negative, 1);
  assert.equal(reviews.needs_manual_review, 1);
});

test('Kategori memakai kendaraan aktual. Akun Admin tidak menerima rating Mitra', async () => {
  prediction = positive;
  const o = await order({ dynamic_payload: { vehicle_type: 'motor' } });
  await upsertDetail({ orderId: o.id, serviceType: 'antar_barang', phase: 'actual', details: { vehicle_type: 'mobil' } });
  assert.equal((await rate(o, { rating: 4, text: 'Pengiriman aman.' })).status, 201);
  await waitFor(async () => (await findReview(o.id))?.analysis);
  assert.equal(requests.at(-1).service_category, 'antar_barang_mobil');
  const previous = (await findById(mitraId)).rating;
  const other = await order({ mitra_id: adminId });
  assert.equal((await rate(other, { rating: 1, mitra_id: mitraId })).status, 201);
  assert.equal((await findById(adminId)).rating, undefined);
  assert.equal((await findById(mitraId)).rating, previous);
});

test('Rating tersimpan sebelum model merespons. Ulasan negatif tidak ditentukan oleh jumlah bintang', async () => {
  let reply;
  prediction = (res) => { reply = res; };
  const o = await order({ service_type: 'cleaning_tandon' });
  const text = 'Tandon masih kotor.';
  const result = await rate(o, { rating: 5, text });
  assert.equal(result.status, 201);
  assert.equal(result.rating, 5);
  await waitFor(() => reply);
  assert.deepEqual(requests.at(-1), { text, service_category: 'cleaning_tandon', order_id: o.id });
  const detail = '/admin/orders/' + o.id;
  assert.equal((await api(detail, admin)).review.analysis, null);
  const negative = {
    ...positive, sentiment: 'negative', label: 0, probabilities: { negative: 0.94, positive: 0.06 },
  };
  reply.json(negative);
  await waitFor(async () => (await findReview(o.id))?.analysis);
  assert.deepEqual((await api(detail, admin)).review.analysis, negative);
  assert.equal((await api(detail + '/review/analyze', admin, {})).status, 200);
  assert.equal(requests.filter((r) => r.order_id === o.id).length, 1);
});

test('Backend otomatis memulihkan ulasan setelah HTTP 503 tanpa permintaan admin', async () => {
  const o = await order({ service_type: 'titip_beli' });
  const text = 'Semua pesanan sesuai.';
  prediction = (res) => {
    prediction = positive;
    res.sendStatus(503);
  };
  assert.equal((await rate(o, { rating: 2, text })).status, 201);
  await waitFor(async () => (await findReview(o.id))?.analysis);
  const payload = { text, order_id: o.id, service_category: 'titip_beli' };
  assert.deepEqual(requests.filter((r) => r.order_id === o.id), [payload, payload]);
  const { review } = await api('/admin/orders/' + o.id, admin);
  assert.equal(review.rating, 2);
  assert.deepEqual(review.analysis, positive);
});

test('Saat server dimulai, hanya ulasan tertulis yang belum memiliki hasil diproses', async () => {
  const o = await order({ service_type: 'cleaning_rumah' });
  const text = 'Rumah sudah rapi.';
  await createReview(o, 5, text);
  assert.deepEqual(await listPendingReviewIds(), [o.id]);
  const before = requests.length;
  prediction = positive;
  await resumePendingReviews();
  await resumePendingReviews();
  assert.deepEqual(requests.slice(before), [{ text, order_id: o.id, service_category: 'cleaning_rumah' }]);
  assert.deepEqual((await findReview(o.id)).analysis, positive);
  assert.deepEqual(await listPendingReviewIds(), []);
});
