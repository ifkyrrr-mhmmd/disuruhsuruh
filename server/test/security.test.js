import './setup.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import axios from 'axios';
import { validateDeployment, databaseOptions } from '../src/config/security.js';
import { publicDetails, redactContacts } from '../src/utils/privacy.js';
import { verifyPaidTransaction } from '../src/adapters/midtrans.adapter.js';
import { sessionHandler } from '../../client/api/session.js';

const secret = () => randomBytes(32).toString('hex');

test('Production requires distinct keys, an HTTPS origin, TLS and matching payment mode', () => {
  const env = {
    NODE_ENV: 'production', FRONTEND_URL: 'https://demo.example',
    JWT_ACCESS_SECRET: secret(), JWT_REFRESH_SECRET: secret(), REFUND_ENCRYPTION_KEY: secret(),
    MIDTRANS_SERVER_KEY: 'SB-' + secret(), MIDTRANS_SIGNATURE_SECRET_KEY: secret(),
    MIDTRANS_IS_PRODUCTION: 'false', DATABASE_URL: 'postgresql://db.example/app?sslmode=disable',
  };
  validateDeployment(env);
  const options = databaseOptions(env.DATABASE_URL, env);
  assert.equal(options.ssl.rejectUnauthorized, true);
  assert.equal(new URL(options.connectionString).searchParams.has('sslmode'), false);
  for (const [key, value] of Object.entries({
    JWT_REFRESH_SECRET: env.JWT_ACCESS_SECRET, FRONTEND_URL: '*', PAYMENT_MOCK_ENABLED: 'true',
    MIDTRANS_IS_PRODUCTION: 'true', MIDTRANS_SIGNATURE_SECRET_KEY: '', TRUST_PROXY_HOPS: 'true',
    REFUND_ENCRYPTION_KEY: '', RAG_API_URL: 'http://demo.example',
  })) {
    assert.throws(() => validateDeployment({ ...env, [key]: value }), new RegExp(key));
  }
});

test('Public details omit coordinates and private notes. AI text masks contact details.', () => {
  assert.deepEqual(publicDetails({ shopping_lat: 1, item_notes: 'private', item_count: 2, order_id: 'internal' }), { item_count: 2 });
  assert.equal(redactContacts('budi@example.org +62 812-3456-7890 ds_abcdef123456 15000'),
    '[email] [telepon] [resi] 15000');
});

test('Sandbox checks the provider status, ID and amount before accepting payment', async t => {
  process.env.MIDTRANS_SERVER_KEY = 'SB-' + secret();
  process.env.MIDTRANS_IS_PRODUCTION = 'false';
  const invoice = { transaction_id: 'dummy', order_id: 'demo', gross_amount: '15000.00' };
  const data = { ...invoice, payment_type: 'qris', transaction_status: 'pending' };
  t.mock.method(axios, 'get', async url => {
    assert.equal(url, 'https://api.sandbox.midtrans.com/v2/dummy/status');
    return { data };
  });
  assert.equal(await verifyPaidTransaction(invoice), false);
  data.transaction_status = 'settlement';
  assert.equal(await verifyPaidTransaction(invoice), true);
  data.gross_amount = '18000.00';
  assert.equal(await verifyPaidTransaction(invoice), false);
});

test('Portal cookie is private and portal-specific. Reject cross-origin session requests.', async t => {
  const handle = sessionHandler('https://api.example/api/v1');
  const headers = { 'content-type': 'application/json', origin: 'https://demo.example', host: 'demo.example', 'x-dss-portal': 'admin' };
  const request = { method: 'POST', headers, body: { username: 'demo', password: secret() } };
  const response = { setHeader(k,v) { this[k] = v; }, end(data) { this.data = JSON.parse(data); } };
  const token = secret();
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: {
    user: { role: 'ADMIN' }, access_token: 'access', refresh_token: token,
  } }));
  await handle({ ...request, headers: { ...headers, origin: 'https://other.example' } }, response);
  assert.equal(response.statusCode, 403);
  assert.equal(upstream.mock.callCount(), 0);
  await handle(request, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.data.data.refresh_token, undefined);
  assert.match(response['Set-Cookie'], /^__Secure-dss_admin=.*HttpOnly; SameSite=Strict; Secure$/);
  assert.equal(response['Cache-Control'], 'private, no-store');
  headers.cookie = response['Set-Cookie'].split(';')[0];
  await handle({ method: 'PUT', headers: { ...headers, 'x-dss-portal': 'mitra' } }, response);
  assert.equal(response.statusCode, 401);
  await handle({ method: 'PUT', headers }, response);
  assert.equal(response.statusCode, 200);
  assert.equal(JSON.parse(upstream.mock.calls[1].arguments[1].body).refresh_token, token);
  await handle({ method: 'DELETE', headers }, response);
  assert.match(response['Set-Cookie'], /Max-Age=0/);
});

test('A signed QRIS invoice settles only after the provider confirms and duplicate events are safe', async t => {
  process.env.MIDTRANS_SERVER_KEY = 'SB-' + secret();
  process.env.MIDTRANS_SIGNATURE_SECRET_KEY = secret();
  process.env.MIDTRANS_IS_PRODUCTION = 'false';
  process.env.PAYMENT_MOCK_ENABLED = 'false';
  const { handleMidtransNotification } = await import('../src/controllers/payment.controller.js');
  const orders = await import('../src/repositories/orderV2.repository.js');
  const payments = await import('../src/repositories/payment.repository.js');
  const order = await orders.insertOrderV2({
    nano_id: 'ds_sandboxdemo', service_type: 'antar_barang', status: 'AWAITING_PAYMENT',
    payment_status: 'UNPAID', final_price: 15000, payment_method: 'QRIS_DIGITAL',
  });
  await payments.createPayment({
    orderId: order.id, method: 'QRIS_DIGITAL', amount: 15000, midtransTransactionId: 'demo-invoice',
  });
  const event = {
    order_id: order.nano_id, status_code: '200', transaction_status: 'settlement',
    transaction_id: 'demo-invoice', gross_amount: '15000.00', payment_type: 'qris',
  };
  event.signature_key = createHash('sha512')
    .update(event.order_id + event.status_code + event.gross_amount + process.env.MIDTRANS_SIGNATURE_SECRET_KEY)
    .digest('hex');
  const send = body => handleMidtransNotification({ body }, {
    status(code) { this.code = code; return this; },
    json() { return this.code; },
  }, error => { throw error; });
  const data = { ...event, transaction_status: 'pending' };
  const provider = t.mock.method(axios, 'get', async () => ({ data }));
  assert.equal(await send({ ...event, signature_key: 'invalid' }), 403);
  assert.equal(await send({ ...event, transaction_id: 'previous' }), 409);
  assert.equal(await send(event), 503);
  assert.equal((await payments.findLatestByOrderId(order.id)).status, 'UNPAID');
  data.transaction_status = 'settlement';
  assert.equal(await send(event), 200);
  assert.equal(await send(event), 200);
  assert.equal(provider.mock.callCount(), 2);
  assert.equal((await payments.findLatestByOrderId(order.id)).status, 'PAID');
  assert.equal((await orders.findOrderByNanoId(order.nano_id)).status, 'COMPLETED');
});
