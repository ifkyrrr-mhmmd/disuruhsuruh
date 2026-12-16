import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { DEFAULT_ADMIN_PHONE, createTrackingWaLink, formatWaPhone } from '../src/utils/whatsapp.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_xxxx@ep-xxxx/neondb';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_characters_long_001';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_minimum_32_characters_long_002';
process.env.PAYMENT_MOCK_ENABLED = 'true';
process.env.MIDTRANS_SERVER_KEY = 'SB-Mid-server-xxxx';
process.env.MIDTRANS_SIGNATURE_SECRET_KEY = 'test-signature-secret';
process.env.REFUND_ENCRYPTION_KEY = 'a'.repeat(64);

const { default: app } = await import('../src/app.js');
const { default: userService } = await import('../src/services/user.service.js');
const { default: userRepo } = await import('../src/repositories/user.repository.js');
const { default: authRepo } = await import('../src/repositories/auth.repository.js');
const { default: orderRepo } = await import('../src/repositories/order.repository.js');
const { default: orderDetailRepo } = await import('../src/repositories/orderDetail.repository.js');
const { default: paymentRepo } = await import('../src/repositories/payment.repository.js');
const { default: aiLogRepo } = await import('../src/repositories/aiLog.repository.js');
const { default: chatRepo } = await import('../src/repositories/chat.repository.js');

let server;
let baseUrl;
let adminToken;
let mitraAToken;
let mitraBToken;
let mitraAId;
let mitraBId;

async function newWorker(username, phone) {
  const password = 'FixtureTeam1!';
  const created = await api('/admin/users', {
    method: 'POST', token: adminToken, body: { username, phone, password, name: username, role: 'MITRA' },
  });
  assert.equal(created.status, 201);
  const login = await api('/auth/login', { method: 'POST', body: { portal: 'mitra', username, password } });
  return { id: created.body.data.user.id, token: login.body.data.access_token };
}

const api = async (path, { method = 'GET', token, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, body: json };
};

test.before(async () => {
  userRepo.clearMemoryUsers();
  authRepo.clearMemoryTokens();
  orderRepo.clearMemoryOrders();
  orderDetailRepo.clearMemoryOrderDetails();
  paymentRepo.clearMemoryPayments();
  aiLogRepo.clearMemoryAiLogs();
  chatRepo.clearMemoryChats();

  await userService.createUser({
    username: 'admine2e',
    password: 'AdminPass2026!',
    name: 'Admin Utama',
    phone: '081200000001',
    role: 'ADMIN',
  });

  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const loginAdmin = await api('/auth/login', {
    method: 'POST',
    body: { portal: 'admin', username: 'admine2e', password: 'AdminPass2026!' },
  });
  assert.equal(loginAdmin.status, 200);
  adminToken = loginAdmin.body.data.access_token;

  const createMitraA = await api('/admin/users', {
    method: 'POST',
    token: adminToken,
    body: {
      username: 'mitraa',
      password: 'MitraAPass123!',
      name: 'Mitra A Samarinda',
      phone: '081200000010',
      role: 'MITRA',
    },
  });
  assert.equal(createMitraA.status, 201);
  mitraAId = createMitraA.body.data.user.id;

  const createMitraB = await api('/admin/users', {
    method: 'POST',
    token: adminToken,
    body: {
      username: 'mitrab',
      password: 'MitraBPass123!',
      name: 'Mitra B Samarinda',
      phone: '081200000020',
      role: 'MITRA',
    },
  });
  assert.equal(createMitraB.status, 201);
  mitraBId = createMitraB.body.data.user.id;

  const loginA = await api('/auth/login', {
    method: 'POST',
    body: { portal: 'mitra', username: 'mitraa', password: 'MitraAPass123!' },
  });
  assert.equal(loginA.status, 200);
  mitraAToken = loginA.body.data.access_token;

  const loginB = await api('/auth/login', {
    method: 'POST',
    body: { portal: 'mitra', username: 'mitrab', password: 'MitraBPass123!' },
  });
  assert.equal(loginB.status, 200);
  mitraBToken = loginB.body.data.access_token;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Katalog layanan, geofence Samarinda, dan estimasi 2-Layer / SOP berjalan', async () => {
  const svcRes = await api('/services');
  assert.equal(svcRes.status, 200);
  assert.equal(svcRes.body.data.services.length, 5);
  assert.equal(svcRes.body.data.districts.length, 10);
  assert.equal(svcRes.body.data.shopping_locations.length, 9);

  // Koordinat luar Samarinda (Balikpapan) wajib ditolak
  const outRes = await api('/pricing/route?dropoff_lat=-1.2654&dropoff_lng=116.8312&service_type=cleaning_rumah');
  assert.equal(outRes.status, 400);
  assert.equal(outRes.body.error_code, 'OUT_OF_COVERAGE');

  // Estimasi Cleaning Rumah deterministik SOP Bab 3
  const estRes = await api('/pricing/estimate', {
    method: 'POST',
    body: {
      service_type: 'cleaning_rumah',
      distance_km: 4.5,
      dropoff_district: 'Samarinda Ulu',
      service_details: {
        dirt_level: 'general cleaning',
        worker_count: 1,
        duration_hours: 2,
      },
    },
  });
  assert.equal(estRes.status, 200);
  assert.equal(estRes.body.data.recommended_price, 338000);
  assert.ok(estRes.body.data.disclaimer);

  // Estimasi Titip Beli (Alfamidi) saat shopping_list masih kosong tidak boleh gagal validasi 400
  const estTitip = await api('/pricing/estimate', {
    method: 'POST',
    body: {
      service_type: 'titip_beli',
      distance_km: 3.5,
      pickup_district: 'Samarinda Kota',
      dropoff_district: 'Samarinda Ulu',
      service_details: {
        shopping_location: 'Alfamidi',
        item_count: 3,
        store_count: 1,
        difficulty_item: 'sederhana',
        shopping_list: '',
      },
    },
  });
  assert.equal(estTitip.status, 200);
  assert.ok(estTitip.body.data.recommended_price >= 20000);
});

test('Flow A (Jalur Cepat): Titip Beli + Talangan + Anti-IDOR + Switch COD/QRIS + Confirm COD', async () => {
  // 1. Customer buat order Titip Beli di Samarinda
  const createRes = await api('/orders', {
    method: 'POST',
    body: {
      service_type: 'titip_beli',
      customer_name: 'Siti Rahma',
      customer_phone: '081255551111',
      pickup_address: 'Pasar Segiri Samarinda',
      dropoff_address: 'Jl. Juanda No. 12 Samarinda',
      pickup_lat: -0.4948,
      pickup_lng: 117.1492,
      dropoff_lat: -0.4830,
      dropoff_lng: 117.1360,
      preferred_payment_method: 'COD',
      service_details: {
        shopping_location: 'Pasar Segiri',
        item_count: 5,
        store_count: 1,
        difficulty_item: 'sederhana',
        shopping_list: 'Beras 5kg, telur 1 piring, bawang merah',
        estimated_items_cost: 90000,
      },
    },
  });
  assert.equal(createRes.status, 201);
  const { id: orderId, nano_id: nanoId, initial_estimated_price: initialPrice } = createRes.body.data;
  assert.equal(createRes.body.data.status, 'PENDING_REVIEW');
  assert.equal(createRes.body.data.dropoff_district, 'Samarinda Ulu');

  // 2. Jika Mitra A sedang Libur, penugasan ditolak 409
  const offRes = await api('/mitra/availability', {
    method: 'PATCH',
    token: mitraAToken,
    body: { is_available: false },
  });
  assert.equal(offRes.status, 200);

  const assignWhileOff = await api(`/admin/orders/${orderId}/assign`, {
    method: 'PATCH',
    token: adminToken,
    body: { mitra_id: mitraAId, expected_status: 'PENDING_REVIEW' },
  });
  assert.equal(assignWhileOff.status, 409);

  // Aktifkan lagi Mitra A lalu tugaskan
  await api('/mitra/availability', {
    method: 'PATCH',
    token: mitraAToken,
    body: { is_available: true },
  });
  const assignRes = await api(`/admin/orders/${orderId}/assign`, {
    method: 'PATCH',
    token: adminToken,
    body: { mitra_id: mitraAId, expected_status: 'PENDING_REVIEW' },
  });
  assert.equal(assignRes.status, 200);
  assert.equal(assignRes.body.data.status, 'MITRA_ASSIGNED');

  // 3. Anti-IDOR: Mitra B dilarang akses / mulai pesanan milik Mitra A
  const idorGet = await api(`/mitra/orders/${orderId}`, { token: mitraBToken });
  assert.equal(idorGet.status, 403);
  const idorStart = await api(`/mitra/orders/${orderId}/start`, {
    method: 'PATCH',
    token: mitraBToken,
    body: { expected_status: 'MITRA_ASSIGNED' },
  });
  assert.equal(idorStart.status, 403);

  // 4. Mitra A mulai kerja -> IN_PROGRESS
  const startRes = await api(`/mitra/orders/${orderId}/start`, {
    method: 'PATCH',
    token: mitraAToken,
    body: { expected_status: 'MITRA_ASSIGNED' },
  });
  assert.equal(startRes.status, 200);
  assert.equal(startRes.body.data.status, 'IN_PROGRESS');

  // 5. Mitra A pilih Jalur Cepat (complete-match) + struk talangan Rp85.000
  const completeRes = await api(`/mitra/orders/${orderId}/complete-match`, {
    method: 'POST',
    token: mitraAToken,
    body: {
      expected_status: 'IN_PROGRESS',
      expected_price: initialPrice,
      items_reimbursement_amount: 85000,
    },
  });
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.body.data.order.status, 'AWAITING_PAYMENT');
  const expectedTotal = initialPrice + 85000;
  assert.equal(completeRes.body.data.payment.amount, expectedTotal);

  // 6. Customer tukar COD -> QRIS_DIGITAL -> kembali COD
  const toQris = await api(`/orders/${nanoId}/payment-method`, {
    method: 'PATCH',
    body: { payment_method: 'QRIS_DIGITAL', expected_status: 'AWAITING_PAYMENT' },
  });
  assert.equal(toQris.status, 200);
  assert.equal(toQris.body.data.payment.method, 'QRIS_DIGITAL');
  assert.ok(toQris.body.data.payment.qris_qr_url);
  assert.equal(toQris.body.data.payment.midtrans_transaction_id, undefined);

  const backToCod = await api(`/orders/${nanoId}/payment-method`, {
    method: 'PATCH',
    body: { payment_method: 'COD', expected_status: 'AWAITING_PAYMENT' },
  });
  assert.equal(backToCod.status, 200);
  assert.equal(backToCod.body.data.payment.method, 'COD');

  // 7. Mitra A konfirmasi COD: nominal salah -> 409; nominal tepat -> COMPLETED & PAID
  const wrongCod = await api(`/mitra/orders/${orderId}/confirm-cod`, {
    method: 'POST',
    token: mitraAToken,
    body: { expected_status: 'AWAITING_PAYMENT', expected_amount: expectedTotal - 1000 },
  });
  assert.equal(wrongCod.status, 409);

  const okCod = await api(`/mitra/orders/${orderId}/confirm-cod`, {
    method: 'POST',
    token: mitraAToken,
    body: { expected_status: 'AWAITING_PAYMENT', expected_amount: expectedTotal },
  });
  assert.equal(okCod.status, 200);
  assert.equal(okCod.body.data.order.status, 'COMPLETED');
  assert.equal(okCod.body.data.order.payment_status, 'PAID');
  assert.equal(okCod.body.data.payment.status, 'PAID');
});

test('Flow B: Cleaning Rumah dihitung ulang dengan SOP dan tagihan QRIS disetujui admin', async () => {
  // 1. Customer buat order Cleaning Rumah (QRIS_DIGITAL)
  const createRes = await api('/orders', {
    method: 'POST',
    body: {
      service_type: 'cleaning_rumah',
      customer_name: 'Budi Santoso',
      customer_phone: '081344442222',
      dropoff_address: 'Perum Bukit Alaya Samarinda',
      dropoff_lat: -0.4721,
      dropoff_lng: 117.1611,
      preferred_payment_method: 'QRIS_DIGITAL',
      service_details: {
        dirt_level: 'light cleaning',
        property_type: 'rumah',
      },
    },
  });
  assert.equal(createRes.status, 201);
  const { id: orderId, nano_id: nanoId } = createRes.body.data;

  // 2. Admin tugaskan Mitra A langsung (postpaid, belum perlu bayar di awal)
  const assignRes = await api(`/admin/orders/${orderId}/assign`, {
    method: 'PATCH',
    token: adminToken,
    body: { mitra_id: mitraAId, member_ids: [mitraBId], cleaning_plan: { worker_count: 2, duration_hours: 3 } },
  });
  assert.equal(assignRes.status, 200);
  assert.equal(assignRes.body.data.dynamic_payload.worker_count, 2);
  const memberStart = await api('/mitra/orders/' + orderId + '/start', { method: 'PATCH', token: mitraBToken, body: {} });
  assert.equal(memberStart.status, 403);
  const duplicate = await api('/admin/orders/manual', {
    method: 'POST', token: adminToken,
    body: { service_type: 'cleaning_rumah', customer_name: 'Uji Sibuk', customer_phone: '081200000038',
      dropoff_address: 'Jl. Mawar Samarinda', distance_km: 4, mitra_id: mitraBId,
      service_details: { dirt_level: 'light cleaning', worker_count: 1, duration_hours: 1 }, custom_final_price: 75000 },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(assignRes.body.data.dynamic_payload.duration_hours, 3);
  assert.equal(assignRes.body.data.initial_estimated_price, createRes.body.data.initial_estimated_price);
  assert.ok(assignRes.body.data.final_price > assignRes.body.data.initial_estimated_price);

  // 3. Mitra A mulai kerja
  await api(`/mitra/orders/${orderId}/start`, {
    method: 'PATCH',
    token: mitraAToken,
    body: { expected_status: 'MITRA_ASSIGNED' },
  });

  // 4. Mitra A preview Prediksi #2 (kondisi aktual heavy cleaning 2 orang 3 jam)
  const actualDetails = {
    dirt_level: 'heavy cleaning',
    worker_count: 2,
    duration_hours: 3,
    property_type: 'rumah',
  };
  const repredictRes = await api(`/mitra/orders/${orderId}/repredict`, {
    method: 'POST',
    token: mitraAToken,
    body: { actual_details: actualDetails },
  });
  assert.equal(repredictRes.status, 200);
  const mitraPredicted = repredictRes.body.data.prediction.recommended_price;
  assert.ok(mitraPredicted > createRes.body.data.initial_estimated_price);
  assert.equal(repredictRes.body.data.prediction.layer2_delta_rp, 0);
  assert.equal(mitraPredicted, 90000 * 2 * 3 + repredictRes.body.data.prediction.layer1_breakdown.transport_fee);

  // 5. Mitra A ajukan penyesuaian ke Admin -> AWAITING_FINAL_PRICE
  const adjustRes = await api(`/mitra/orders/${orderId}/submit-adjustment`, {
    method: 'POST',
    token: mitraAToken,
    body: {
      expected_status: 'IN_PROGRESS',
      actual_details: actualDetails,
      mitra_adjustment_notes: 'Dapur dan kamar mandi berkerak tebal, butuh 2 orang selama 3 jam.',
    },
  });
  assert.equal(adjustRes.status, 200);
  assert.equal(adjustRes.body.data.order.status, 'AWAITING_FINAL_PRICE');

  // 6. Admin finalisasi dengan override Rp500.000
  const finalizeRes = await api(`/admin/orders/${orderId}/finalize-price`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      expected_status: 'AWAITING_FINAL_PRICE',
      expected_mitra_price: mitraPredicted,
      decision: 'override',
      final_price: 500000,
      price_override_reason: 'Diskon pembulatan pelanggan tetap atas kesepakatan WA.',
    },
  });
  assert.equal(finalizeRes.status, 200);
  assert.equal(finalizeRes.body.data.order.status, 'AWAITING_PAYMENT');
  assert.equal(finalizeRes.body.data.payment.method, 'QRIS_DIGITAL');
  assert.equal(finalizeRes.body.data.payment.amount, 500000);
  assert.ok(finalizeRes.body.data.payment.qris_qr_url);

  // 7. Customer tracking menampilkan perbandingan Awal vs Aktual dan alasan perubahan
  const trackRes = await api(`/orders/${nanoId}`);
  assert.equal(trackRes.status, 200);
  const track = trackRes.body.data;
  assert.equal(track.pricing.has_price_change, true);
  assert.equal(track.pricing.final_price, 500000);
  assert.equal(track.details.initial.dirt_level, 'light cleaning');
  assert.equal(track.details.actual.dirt_level, 'heavy cleaning');
  assert.ok(track.pricing.mitra_adjustment_notes.includes('berkerak'));
  assert.ok(track.pricing.price_override_reason.includes('Diskon'));
  assert.equal(track.can_switch_payment, true);

  // 8. Webhook Midtrans expire: tidak membatalkan pekerjaan mitra (tetap AWAITING_PAYMENT)
  const buildSig = (grossAmount, statusCode = '200') =>
    crypto.createHash('sha512').update(`${nanoId}${statusCode}${grossAmount}${process.env.MIDTRANS_SIGNATURE_SECRET_KEY}`).digest('hex');

  const expireHook = await api('/payments/notification', {
    method: 'POST',
    body: {
      order_id: nanoId,
      status_code: '202',
      gross_amount: '500000.00',
      transaction_status: 'expire',
      signature_key: buildSig('500000.00', '202'),
    },
  });
  assert.equal(expireHook.status, 200);
  assert.equal(expireHook.body.data.order_status, 'AWAITING_PAYMENT');

  // Customer regenerasi QRIS lalu webhook settlement melunasi -> COMPLETED & PAID
  const regenQris = await api(`/orders/${nanoId}/payment-method`, {
    method: 'PATCH',
    body: { payment_method: 'QRIS_DIGITAL', expected_status: 'AWAITING_PAYMENT' },
  });
  assert.equal(regenQris.status, 200);

  const settleHook = await api('/payments/notification', {
    method: 'POST',
    body: {
      order_id: nanoId,
      status_code: '200',
      gross_amount: '500000.00',
      transaction_status: 'settlement',
      transaction_id: 'trx_midtrans_live_001',
      signature_key: buildSig('500000.00', '200'),
    },
  });
  assert.equal(settleHook.status, 200);
  assert.equal(settleHook.body.data.order_status, 'COMPLETED');
  assert.equal(settleHook.body.data.payment_status, 'PAID');
});

test('Flow C: Pembatalan Customer, Manual Order layanan_lainnya, Analytics DS, dan RAG Chatbot', async () => {
  // 1. Customer buat order lalu batal di PENDING_REVIEW
  const orderRes = await api('/orders', {
    method: 'POST',
    body: {
      service_type: 'cleaning_tandon',
      customer_name: 'Rina Wijaya',
      customer_phone: '085211119999',
      dropoff_address: 'Jl. Antasari Samarinda',
      dropoff_lat: -0.4948,
      dropoff_lng: 117.1492,
      service_details: {
        tank_count: 1,
        tank_capacity_label: '600-1000 L',
        tank_position: 'atap',
        dirt_level: 'normal',
      },
    },
  });
  assert.equal(orderRes.status, 201);
  const cancelNanoId = orderRes.body.data.nano_id;

  const cancelOk = await api(`/orders/${cancelNanoId}/cancel`, {
    method: 'PATCH',
    body: { expected_status: 'PENDING_REVIEW' },
  });
  assert.equal(cancelOk.status, 200);
  assert.deepEqual(Object.keys(cancelOk.body.data).sort(), ['nano_id', 'status']);
  assert.equal(cancelOk.body.data.status, 'CANCELLED_BY_USER');

  const cancelAgain = await api(`/orders/${cancelNanoId}/cancel`, {
    method: 'PATCH',
    body: { expected_status: 'PENDING_REVIEW' },
  });
  assert.equal(cancelAgain.status, 409);

  // 2. Admin buat manual order layanan_lainnya
  const manualRes = await api('/admin/orders/manual', {
    method: 'POST',
    token: adminToken,
    body: {
      service_type: 'layanan_lainnya',
      customer_name: 'Hendra WA',
      customer_phone: '081233338888',
      dropoff_address: 'Jl. Slamet Riyadi Samarinda',
      dropoff_district: 'Sungai Kunjang',
      custom_service_notes: 'Bantu angkat lemari pakaian pindah kamar lantai 2',
      custom_final_price: 120000,
    },
  });
  assert.equal(manualRes.status, 201);
  assert.equal(manualRes.body.data.final_price, 120000);
  assert.equal(manualRes.body.data.service_type, 'layanan_lainnya');

  // 3. Admin stats & DS analytics
  const statsRes = await api('/admin/stats', { token: adminToken });
  assert.equal(statsRes.status, 200);
  assert.ok(statsRes.body.data.total >= 4);
  assert.equal(statsRes.body.data.completed, 2);

  const analyticsRes = await api('/admin/analytics', { token: adminToken });
  assert.equal(analyticsRes.status, 200);
  assert.ok(analyticsRes.body.data.by_district.length >= 2);
  assert.ok(analyticsRes.body.data.by_service.length >= 3);
  assert.ok(analyticsRes.body.data.by_hour.length >= 1);
  assert.equal(analyticsRes.body.data.pricing_accuracy.adjusted_orders, 1);

  // 4. Public RAG Chatbot + riwayat sesi
  const chatRes = await api('/chat', {
    method: 'POST',
    body: { message: 'Berapa tarif antar barang motor di Samarinda?' },
  });
  assert.equal(chatRes.status, 200);
  const { session_token: sessionToken } = chatRes.body.data;
  assert.ok(sessionToken);
  assert.ok(chatRes.body.data.reply.length > 10);

  const histRes = await api(`/chat/${sessionToken}`);
  assert.equal(histRes.status, 200);
  assert.equal(histRes.body.data.messages.length, 2);
  assert.equal(histRes.body.data.messages[0].role, 'user');
  assert.equal(histRes.body.data.messages[1].role, 'assistant');

  const privateRes = await api('/chat', {
    method: 'POST',
    body: { message: 'Bagaimana cara pesan?', session_token: sessionToken, persist_history: false },
  });
  assert.equal(privateRes.status, 200);
  assert.equal(privateRes.body.data.session_token, null);
  assert.equal(privateRes.body.data.message_id, null);
  assert.ok(privateRes.body.data.reply.length > 10);

  const historyAfterPrivateChat = await api(`/chat/${sessionToken}`);
  assert.deepEqual(historyAfterPrivateChat.body.data.messages, histRes.body.data.messages);
});

test('Titip Beli tanpa toko memakai estimasi awal lalu menghitung titik aktual mitra', async () => {
  const draft = {
    service_type: 'titip_beli',
    customer_name: 'Pelanggan Uji',
    customer_phone: '081200000031',
    dropoff_address: 'Titik tujuan uji',
    dropoff_lat: -0.513781,
    dropoff_lng: 117.1095202,
    service_details: { item_count: 2, store_count: 5 },
    shopping_items: ['Beras 5 kg', 'Minyak 2 L'],
  };
  for (const shopping_location of [null, '', undefined]) {
    const preview = await api('/pricing/estimate', {
      method: 'POST', body: { service_type: 'titip_beli', distance_km: 3, service_details: { shopping_location } },
    });
    assert.equal(preview.status, 200);
    assert.equal(preview.body.data.recommended_price, 20000);
  }
  const tooManyStores = await api('/orders', {
    method: 'POST', body: { ...draft, service_details: { ...draft.service_details, store_count: 6 } },
  });
  assert.equal(tooManyStores.status, 400);
  const mismatchedItems = await api('/orders', { method: 'POST', body: { ...draft, shopping_items: ['Beras'] } });
  assert.equal(mismatchedItems.status, 400);
  const orderIdResponse = await api('/orders', {
    method: 'POST', body: { ...draft, service_details: { ...draft.service_details, store_count: 1 } },
  });
  assert.equal(orderIdResponse.status, 201);
  const { id, nano_id, distance_km, initial_estimated_price } = orderIdResponse.body.data;
  assert.equal(distance_km, 3);
  assert.equal(initial_estimated_price, 20000);

  const assigned = await api(`/admin/orders/${id}/assign`, {
    method: 'PATCH', token: adminToken, body: { mitra_id: mitraAId },
  });
  assert.equal(assigned.status, 200);
  const started = await api(`/mitra/orders/${id}/start`, { method: 'PATCH', token: mitraAToken, body: {} });
  assert.equal(started.status, 200);
  const postMitra = (action, body) => api(`/mitra/orders/${id}/${action}`, { method: 'POST', token: mitraAToken, body });
  const match = await postMitra('complete-match', {});
  assert.equal(match.status, 400);

  const actual = { shopping_location: 'Mall Lembuswana', store_count: 2, difficulty_item: 'sedang/banyak' };
  assert.equal((await postMitra('repredict', { actual_details: actual })).status, 400);
  assert.equal((await postMitra('repredict', {
    actual_details: actual, shopping_point: { lat: -6.2, lng: 106.8 },
  })).status, 400);

  const payload = {
    actual_details: actual,
    shopping_point: { lat: -0.4948, lng: 117.1492, address: 'Toko uji di Mall Lembuswana' },
  };
  const repredicted = await postMitra('repredict', payload);
  assert.equal(repredicted.status, 200);
  assert.ok(repredicted.body.data.distance_km > 3);
  assert.ok(repredicted.body.data.prediction.recommended_price > initial_estimated_price);
  assert.equal(repredicted.body.data.route_is_estimate, true);
  assert.deepEqual(repredicted.body.data.geometry[0], [payload.shopping_point.lat, payload.shopping_point.lng]);

  const secondPoint = { lat: -0.5139, lng: 117.111 };
  const recalculated = await postMitra('repredict', { ...payload, shopping_point: secondPoint });
  assert.equal(recalculated.status, 200);
  assert.notEqual(recalculated.body.data.distance_km, repredicted.body.data.distance_km);
  assert.deepEqual(recalculated.body.data.geometry[0], [secondPoint.lat, secondPoint.lng]);

  const adjustment = await postMitra('submit-adjustment', {
    ...payload, items_reimbursement_amount: 85000, mitra_adjustment_notes: 'Toko ditentukan saat belanja.',
  });
  assert.equal(adjustment.status, 200);
  assert.equal(adjustment.body.data.order.items_reimbursement_amount, 85000);
  const tracking = await api(`/orders/${nano_id}`);
  assert.equal(tracking.body.data.details.initial.shopping_location, null);
  assert.equal(tracking.body.data.details.initial.shopping_list, 'Beras 5 kg\nMinyak 2 L');
  assert.equal(tracking.body.data.details.actual.shopping_location, actual.shopping_location);
  assert.equal(tracking.body.data.details.actual.route_distance_km, repredicted.body.data.distance_km);
  assert.equal(tracking.body.data.details.actual.shopping_address, payload.shopping_point.address);
  assert.equal(tracking.body.data.distance_km, 3);
});

test('Tandon yang wajib survei menunggu harga manual sebelum tagihan diterbitkan', async () => {
  const { id: mitraAId, token: mitraAToken } = await newWorker('tandonlead', '081200000080');
  const serviceDetails = { tank_capacity_label: '>3000 L', tank_count: 1, dirt_level: 'normal' };
  const created = await api('/orders', {
    method: 'POST',
    body: {
      service_type: 'cleaning_tandon', customer_name: 'Pelanggan Survei Uji', customer_phone: '081200000035',
      dropoff_address: 'Lokasi survei uji', dropoff_lat: -0.513781, dropoff_lng: 117.1095202,
      service_details: serviceDetails,
    },
  });
  assert.equal(created.status, 201);
  const { id, nano_id, prediction, payment } = created.body.data;
  assert.equal(prediction.recommended_price, null);
  assert.equal(payment, null);
  const pending = await api(`/orders/${nano_id}`);
  assert.equal(pending.body.data.pricing.survey_pending, true);
  assert.equal(pending.body.data.pricing.total_payable, null);
  assert.equal(pending.body.data.payment, null);

  const assign = await api(`/admin/orders/${id}/assign`, {
    method: 'PATCH', token: adminToken, body: { mitra_id: mitraAId, member_ids: [mitraBId] },
  });
  assert.equal(assign.status, 200);
  const started = await api(`/mitra/orders/${id}/start`, { method: 'PATCH', token: mitraAToken, body: {} });
  assert.equal(started.status, 200);
  const fast = await api(`/mitra/orders/${id}/complete-match`, { method: 'POST', token: mitraAToken, body: {} });
  assert.equal(fast.status, 400);

  const adjusted = await api(`/mitra/orders/${id}/submit-adjustment`, {
    method: 'POST', token: mitraAToken,
    body: { actual_details: serviceDetails, mitra_adjustment_notes: 'Survei tandon 4.000 liter sudah selesai.' },
  });
  assert.equal(adjusted.status, 200);
  assert.equal(adjusted.body.data.order.mitra_predicted_price, null);
  const detail = await api(`/admin/orders/${id}`, { token: adminToken });
  assert.equal(detail.body.data.requires_survey, true);

  const approve = await api(`/admin/orders/${id}/finalize-price`, {
    method: 'PATCH', token: adminToken, body: { decision: 'approve_mitra' },
  });
  assert.equal(approve.status, 400);
  const finalized = await api(`/admin/orders/${id}/finalize-price`, {
    method: 'PATCH', token: adminToken,
    body: { decision: 'override', final_price: 390000, price_override_reason: 'Tarif ditetapkan setelah survei.' },
  });
  assert.equal(finalized.status, 200);
  assert.equal(finalized.body.data.payment.amount, 390000);
  const tracking = await api(`/orders/${nano_id}`);
  assert.equal(tracking.body.data.pricing.survey_pending, false);
  assert.equal(tracking.body.data.pricing.total_payable, 390000);
});

test('Harga jasa manual Admin dipertahankan saat Mitra menerbitkan tagihan', async () => {
  const { id: mitraAId, token: mitraAToken } = await newWorker('manuallead', '081200000081');
  const manual = await api('/admin/orders/manual', {
    method: 'POST', token: adminToken,
    body: {
      service_type: 'cleaning_rumah', customer_name: 'Pelanggan Uji', customer_phone: '081200000038',
      dropoff_address: 'Jl. Mawar Samarinda', distance_km: 4, mitra_id: mitraAId,
      service_details: { dirt_level: 'light cleaning', worker_count: 1, duration_hours: 2 },
      custom_final_price: 160000,
    },
  });
  assert.equal(manual.status, 201);
  const { id, initial_estimated_price: initialPrice } = manual.body.data;
  assert.equal(initialPrice, 137000);
  const start = await api(`/mitra/orders/${id}/start`, { method: 'PATCH', token: mitraAToken, body: {} });
  assert.equal(start.status, 200);
  const complete = (price) => api(`/mitra/orders/${id}/complete-match`, {
    method: 'POST', token: mitraAToken, body: { expected_price: price },
  });
  assert.equal((await complete(initialPrice)).status, 409);
  const result = await complete(160000);
  assert.equal(result.status, 200);
  assert.equal(result.body.data.order.final_price, 160000);
  assert.equal(result.body.data.payment.amount, 160000);
});

test('Filter Admin diterapkan sebelum pembagian halaman dan sesuai ringkasan', async () => {
  const get = async (path) => {
    const response = await api(path, { token: adminToken });
    assert.equal(response.status, 200);
    return response.body.data;
  };
  for (const status of ['REFUNDED', 'IN_PROGRESS', 'REFUND_REQUESTED', 'COMPLETED', 'PAYMENT_CONFIRMED']) {
    await orderRepo.insertOrder({ status });
  }
  const stats = await get('/admin/stats');
  const active = await get('/admin/orders?status=ACTIVE');
  assert.equal(active.orders.length, stats.active);
  assert.ok(active.orders.every((order) => ['CONFIRMED', 'PAYMENT_CONFIRMED', 'MITRA_ASSIGNED', 'IN_PROGRESS'].includes(order.status)));
  const refunds = await get('/admin/orders?status=REFUND');
  assert.equal(refunds.orders.length, stats.refund);
  assert.ok(refunds.orders.some((order) => order.status === 'REFUNDED'));
  assert.ok(refunds.orders.some((order) => order.status === 'REFUND_REQUESTED'));
  const page = await get('/admin/orders?status=REFUND&limit=1&offset=1');
  assert.deepEqual(page.orders, refunds.orders.slice(1, 2));
});

test('Kontak publik hanya memberikan nomor WhatsApp Admin resmi yang aktif', async () => {
  const fallback = await api('/contact');
  assert.equal(fallback.status, 200);
  assert.deepEqual(fallback.body.data, { whatsapp: DEFAULT_ADMIN_PHONE });

  const admin = await userRepo.createUser({
    username: 'superadmin', name: 'Kontak Uji', role: 'ADMIN', phone: '+6281230000001',
  });
  const contact = await api('/contact');
  assert.deepEqual(contact.body.data, { whatsapp: '081230000001' });
  await userRepo.updateActiveStatus(admin.id, false);
  assert.deepEqual((await api('/contact')).body.data, { whatsapp: DEFAULT_ADMIN_PHONE });
});

test('Tautan konfirmasi memakai awalan 62 dan menyertakan resi pesanan', () => {
  const url = new URL(createTrackingWaLink(DEFAULT_ADMIN_PHONE, 'ds_test123'));
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, '/62' + DEFAULT_ADMIN_PHONE.slice(1));
  assert.match(url.searchParams.get('text'), /\[ds_test123\]/);
  assert.equal(formatWaPhone('+62 812-3456-7890'), '6281234567890');
});

test('Pickup dengan helper: penugasan tim, harga admin, satu ulasan untuk kedua mitra', async () => {
  const lead = await newWorker('pickuplead', '081200000082');
  const helper = await newWorker('pickuphelper', '081200000083');
  const created = await api('/orders', {
    method: 'POST',
    body: {
      service_type: 'antar_barang', customer_name: 'Pelanggan Uji', customer_phone: '081255551111',
      pickup_address: 'Pasar Segiri Samarinda', dropoff_address: 'Jl. Juanda No. 12 Samarinda',
      pickup_lat: -0.4948, pickup_lng: 117.1492, dropoff_lat: -0.483, dropoff_lng: 117.136,
      preferred_payment_method: 'COD',
      service_details: { vehicle_type: 'mobil', needs_helper: true, item_notes: 'Lemari' },
    },
  });
  assert.equal(created.status, 201);
  const { id, nano_id } = created.body.data;
  assert.equal(created.body.data.initial_estimated_price >= 235000, true);
  const assign = member_ids => api('/admin/orders/' + id + '/assign', {
    method: 'PATCH', token: adminToken, body: { mitra_id: lead.id, member_ids },
  });
  assert.equal((await assign([])).status, 400);
  assert.equal((await assign([lead.id])).status, 400);
  assert.equal((await assign([helper.id])).status, 200);
  const tasks = await api('/mitra/orders', { token: helper.token });
  assert.ok(tasks.body.data.orders.some(o => o.id === id && o.is_member));
  const act = (method, action, body = {}) => api('/mitra/orders/' + id + '/' + action, { method, token: lead.token, body });
  assert.equal((await act('PATCH', 'start')).status, 200);
  const finished = await act('POST', 'complete-match', { expected_price: created.body.data.initial_estimated_price });
  assert.equal(finished.body.data.order.status, 'AWAITING_FINAL_PRICE');
  assert.equal(finished.body.data.payment, null);
  const final = await api('/admin/orders/' + id + '/finalize-price', {
    method: 'PATCH', token: adminToken,
    body: { decision: 'override', final_price: 250000, price_override_reason: 'Termasuk helper' },
  });
  assert.equal(final.body.data.payment.amount, 250000);
  assert.equal((await act('POST', 'confirm-cod', { expected_amount: 250000 })).status, 200);
  const review = await api('/orders/' + nano_id + '/review', { method: 'POST', body: { rating: 4 } });
  assert.ok(review.status === 200 || review.status === 201);
  for (const { token } of [lead, helper]) {
    const profile = await api('/mitra/profile-stats', { token });
    assert.deepEqual(profile.body.data, { completed: 1, rating: 4 });
  }
});

test('Nama orang hanya menerima huruf dan spasi, username tetap alfanumerik', async () => {
  const { personName } = await import('../src/validators/personName.js');
  const { createUserSchema } = await import('../src/validators/user.validator.js');
  const { createOrderSchema } = await import('../src/schemas/order.schema.js');
  for (const input of ['Siti2', 'Ayu\u{1F600}', 'Budi!', 'A.B', 'A-B', "O'Neil", 'A\u200BB', 'A\tB', 'A\u3164B', '  ', 'A', 'B'.repeat(101), null, 123]) {
    assert.ok(personName.required().validate(input).error);
    assert.ok(createOrderSchema.extract('customer_name').validate(input).error);
  }
  assert.equal(personName.validate('  Jose\u0301   Putra ').value, 'Jos\u00e9 Putra');
  assert.ifError(personName.validate('Ab').error);
  assert.ifError(personName.validate('A'.repeat(100)).error);
  assert.ifError(createUserSchema.extract('username').validate('mitra01').error);
});

test('API menolak nama tidak valid pada pesanan, akun, penugasan dan refund', async () => {
  for (const [path, field, method = 'POST'] of [
    ['/orders', 'customer_name'],
    ['/admin/orders/manual', 'customer_name'],
    ['/admin/users', 'name'],
    ['/admin/orders', 'customer_name'],
    ['/admin/orders/tes/approve', 'assigned_mitra_name', 'PATCH'],
    ['/admin/orders/tes/status', 'assigned_mitra_name', 'PATCH'],
    ['/orders/tes/refund-request', 'account_holder_name'],
  ]) {
    const result = await api(path, {
      method,
      token: path.startsWith('/admin/') ? adminToken : undefined,
      body: { [field]: 'Budi12!' },
    });
    assert.equal(result.status, 400, path);
    assert.ok(result.body.errors?.some((e) => e.field === field && e.message.includes('huruf dan spasi')), path);
  }
});
