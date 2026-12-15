import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_xxxx@ep-xxxx/neondb';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_key_for_disuruhsuruh_2026_secure_min32';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_key_for_disuruhsuruh_2026_secure_min32';

const { default: app } = await import('../src/app.js');
const { default: userService } = await import('../src/services/user.service.js');
const { clearMemoryUsers } = await import('../src/repositories/user.repository.js');
const { clearMemoryTokens } = await import('../src/repositories/auth.repository.js');

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

test.beforeEach(() => {
  clearMemoryUsers();
  clearMemoryTokens();
});

const request = async (path, { method = 'GET', token, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
};

test('Auth v2: Admin login, create Mitra, Mitra login, portal lock, dan refresh token rotation', async () => {
  await userService.createUser({
    name: 'Admin Uji',
    username: 'adminuji',
    phone: '085200001001',
    password: 'AdminPassword123!',
    role: 'ADMIN',
  });

  // 1. Admin gagal login di portal mitra (403)
  const wrongPortal = await request('/auth/login', {
    method: 'POST',
    body: { portal: 'mitra', username: 'adminuji', password: 'AdminPassword123!' },
  });
  assert.equal(wrongPortal.status, 403);
  assert.equal(wrongPortal.json.error_code, 'AUTHORIZATION_ERROR');

  // 2. Admin login sukses di portal admin
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: { portal: 'admin', username: 'adminuji', password: 'AdminPassword123!' },
  });
  assert.equal(adminLogin.status, 200);
  assert.ok(adminLogin.json.data.access_token);
  assert.ok(adminLogin.json.data.refresh_token);
  assert.equal(adminLogin.json.data.user.password_hash, undefined);

  const adminToken = adminLogin.json.data.access_token;

  // 3. Admin membuat akun Mitra baru
  const createMitra = await request('/admin/users', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Budi Mitra',
      username: 'budimitra',
      phone: '085200002002',
      password: 'MitraPassword123!',
      role: 'MITRA',
    },
  });
  assert.equal(createMitra.status, 201);
  assert.equal(createMitra.json.data.user.role, 'MITRA');
  assert.equal(createMitra.json.data.user.password_hash, undefined);
  const mitraId = createMitra.json.data.user.id;

  // 4. Mitra login sukses di portal mitra
  const mitraLogin = await request('/auth/login', {
    method: 'POST',
    body: { portal: 'mitra', username: 'budimitra', password: 'MitraPassword123!' },
  });
  assert.equal(mitraLogin.status, 200);
  const mitraAccess = mitraLogin.json.data.access_token;
  const mitraRefresh = mitraLogin.json.data.refresh_token;

  // 5. Mitra ditolak mengakses rute Admin (403)
  const forbiddenAdmin = await request('/admin/users', { token: mitraAccess });
  assert.equal(forbiddenAdmin.status, 403);
  assert.equal(forbiddenAdmin.json.error_code, 'AUTHORIZATION_ERROR');

  // 6. Mitra dapat mengubah status ketersediaan (Siap Kerja -> Libur)
  const toggleAvail = await request('/mitra/availability', {
    method: 'PATCH',
    token: mitraAccess,
    body: { is_available: false },
  });
  assert.equal(toggleAvail.status, 200);
  assert.equal(toggleAvail.json.data.user.is_available, false);

  // 7. Refresh token rotation berhasil dan token lama langsung hangus
  const refreshed = await request('/auth/refresh', {
    method: 'PUT',
    body: { refresh_token: mitraRefresh },
  });
  assert.equal(refreshed.status, 200);
  const newRefresh = refreshed.json.data.refresh_token;
  assert.notEqual(newRefresh, mitraRefresh);

  const replayOld = await request('/auth/refresh', {
    method: 'PUT',
    body: { refresh_token: mitraRefresh },
  });
  assert.equal(replayOld.status, 401);

  // 8. Admin menonaktifkan akun Mitra -> sesi refresh langsung dicabut
  const disableMitra = await request(`/admin/users/${mitraId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { is_active: false },
  });
  assert.equal(disableMitra.status, 200);
  assert.equal(disableMitra.json.data.user.is_active, false);

  const refreshAfterDisable = await request('/auth/refresh', {
    method: 'PUT',
    body: { refresh_token: newRefresh },
  });
  assert.equal(refreshAfterDisable.status, 401);
});

test('Auth v2: Admin tidak boleh menonaktifkan akun sendiri dan reset password mencabut sesi lama', async () => {
  const admin = await userService.createUser({
    name: 'Admin Kedua',
    username: 'adminkedua',
    phone: '085200003003',
    password: 'AdminPassword123!',
    role: 'ADMIN',
  });

  const loginRes = await request('/auth/login', {
    method: 'POST',
    body: { portal: 'admin', username: 'adminkedua', password: 'AdminPassword123!' },
  });
  const token = loginRes.json.data.access_token;
  const oldRefresh = loginRes.json.data.refresh_token;

  const selfDisable = await request(`/admin/users/${admin.id}/status`, {
    method: 'PATCH',
    token,
    body: { is_active: false },
  });
  assert.equal(selfDisable.status, 400);
  assert.equal(selfDisable.json.error_code, 'INVARIANT_ERROR');

  const resetRes = await request(`/admin/users/${admin.id}/reset-password`, {
    method: 'PATCH',
    token,
    body: { new_password: 'NewStrongPassword456!' },
  });
  assert.equal(resetRes.status, 200);

  const oldRefreshAttempt = await request('/auth/refresh', {
    method: 'PUT',
    body: { refresh_token: oldRefresh },
  });
  assert.equal(oldRefreshAttempt.status, 401);

  const reloginRes = await request('/auth/login', {
    method: 'POST',
    body: { portal: 'admin', username: 'adminkedua', password: 'NewStrongPassword456!' },
  });
  assert.equal(reloginRes.status, 200);
});

test('A session rotates once, stays active across tabs and ends on logout', async () => {
  const credentials = { username: 'demoportal', password: 'OnlyForUnitTests!', portal: 'admin' };
  await userService.createUser({ ...credentials, name: 'Akun Tes', phone: '081200000009', role: 'ADMIN' });
  const { json } = await request('/auth/login', { method: 'POST', body: credentials });
  const { access_token: token, refresh_token } = json.data;
  const responses = await Promise.all([1, 2].map(() =>
    request('/auth/refresh', { method: 'PUT', body: { refresh_token } })));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
  assert.equal((await request('/auth/me', { token })).status, 200);
  const rotated = responses.find(r => r.status === 200).json.data;
  const logout = await request('/auth/logout', {
    method: 'DELETE', body: { refresh_token: rotated.refresh_token },
  });
  assert.equal(logout.status, 200);
  assert.equal((await request('/auth/me', { token })).status, 401);
  assert.equal((await request('/auth/me', { token: rotated.access_token })).status, 401);
});
