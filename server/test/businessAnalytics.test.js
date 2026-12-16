import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import AdmZip from 'adm-zip';
import { preprocessDataset } from '../src/services/analyticsDataset.service.js';
import { analyzeDatasets } from '../src/services/businessAnalytics.service.js';

const header = 'Tanggal;Cust;ID Order;Petugas;Cash;Potongan Admin;Uang Freelence;Biaya Mobil;Keterangan;Daerah Pengambilan;Daerah Singgahan;Daerah Pengantaran';
const october = [
  header,
  '10/10/2026;abc;dss1;Nabill;Rp 25.000;0;25000;-;jasa antar;sempaja;A;Lambung',
  '10/10/2026;ABC;dss1;Nabil Makarim;10000;1000;9000;;Jasa Antar;Sempaja;A;Lambung',
  '11/10/2026;DEF;dss2;-Nicky;50000;5000;45000;8000;Jasa Perbaikan;Samarinda;;Palaran',
  '12/10/2026;GHI;dss3;;;0;-;;Cancel;;;',
].join('\n');
const november = [
  header.replace('Cust', 'ID Cust').replace('Keterangan', 'Jenis Jasa'),
  '2026-11-01;abc;dss1;Ridho A;170000;17000;153000;-;Jasa Angkutan;Lambung;;Sempaja',
  '-;;dss2;Trtiono;20000;2000;18000;;Jasa Antar;Palaran;;Lambung',
  '2026-11-04;XYZ;dss3;Ridho A;100000;15000;85000;9000;Cancel;Sempaja;;',
  ';;;;;;;;;;;;',
].join('\n');
const dataset = (csv) => ({ records: preprocessDataset('transaksi.csv', Buffer.from(csv)) });

test('Menghitung pesanan per bulan, penugasan per baris, dan empat komponen keuangan tanpa pembatalan', () => {
  const data = analyzeDatasets([dataset(november), dataset(october), dataset(october)]);
  assert.equal(data.total_records, 7);
  assert.deepEqual(data.kpi.operational, {
    total_completed_orders: 4, total_cancel_orders: 2, cancel_rate_pct: 33.33, total_staff_assignments: 5,
    active_staff: 5, avg_staff_per_order: 1.25, total_customers_all: 4, total_customers_completed: 2,
  });
  assert.deepEqual(data.kpi.financial, {
    total_cash: 275000, total_admin_fee: 25000, total_freelancer_payment: 250000, total_car_cost: 8000,
  });
  assert.equal(data.missing_dates, 1);
  assert.deepEqual(data.charts.daily_trend.map((r) => r.date), ['2026-10-10', '2026-10-11', '2026-11-01']);
  assert.deepEqual(data.charts.monthly_comparison.map((r) => r.orders), [2, 2]);
  assert.equal(data.charts.service_distribution[0].orders, 2);
  assert.equal(data.charts.service_distribution[0].assignments, 3);
  assert.equal(data.business_insights.length, 5);
  assert.match(data.business_insights.at(-1), /November 2026.*Oktober 2026/);
  assert.ok(data.filter_options.service_types.includes('Jasa Lainnya'));
  assert.ok(data.filter_options.staff_names.includes('Nabil Makarim'));
  assert.ok(data.filter_options.staff_names.includes('Nabil'));
  assert.equal(data.records.find((r) => r.staff_name === 'Nabil').admin_fee, 0);
});

test('Filter gabungan memperbarui seluruh hasil, tanggal inklusif dan tanggal kosong hanya ikut rekap bulan', () => {
  const files = [dataset(october), dataset(november)];
  const data = analyzeDatasets(files, {
    month: 'Oktober 2026', start_date: '2026-10-10', end_date: '2026-10-10',
    service_type: 'Jasa Antar', staff_name: 'Nabil', area: 'A',
  });
  assert.equal(data.total_records, 1);
  assert.equal(data.charts.top_staff[0].staff_name, 'Nabil');
  assert.deepEqual(data.charts.top_areas.pickup, [{ area: 'Sempaja', count: 1 }]);
  assert.equal(data.kpi.financial.total_cash, 25000);
  assert.equal(analyzeDatasets(files, { month: '2026-11' }).total_records, 3);
  assert.equal(analyzeDatasets(files, { start_date: '2026-11-01' }).total_records, 2);
  const empty = analyzeDatasets(files, { area: 'Belum ada' });
  assert.equal(empty.status, 'empty');
  assert.equal(empty.kpi.operational.cancel_rate_pct, 0);
  assert.deepEqual(empty.business_insights, []);
  assert.deepEqual(empty.filter_options, data.filter_options);
  const cancelled = analyzeDatasets(files, { service_type: 'Cancel' });
  assert.equal(cancelled.kpi.financial.total_cash, 0);
  assert.equal(cancelled.kpi.operational.cancel_rate_pct, 100);
});

test('Membaca sel dan tanggal Excel, menolak kolom, tanggal, nominal, dan berkas rusak', () => {
  const zip = new AdmZip();
  const cells = (values, line) => '<row>' + values.map((value, i) =>
    '<c r="' + String.fromCharCode(65 + i) + line + '" t="inlineStr"><is><t>' + value + '</t></is></c>').join('') + '</row>';
  const serial = Date.UTC(2026, 10, 1) / 86400000 + 25569;
  const xml = '<worksheet><sheetData>' + cells(header.split(';'), 1) +
    cells([serial, 'cust', 'dss1', 'Nabill', '15000', '0', '15000', '-', 'Jasa Antar'], 2) + '</sheetData></worksheet>';
  zip.addFile('xl/workbook.xml', Buffer.from('<workbook><sheets><sheet r:id="rId1"/></sheets></workbook>'));
  zip.addFile('xl/_rels/workbook.xml.rels', Buffer.from('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'));
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(xml));
  const [row] = preprocessDataset('data.xlsx', zip.toBuffer());
  assert.equal(row.order_date, '2026-11-01');
  assert.equal(row.staff_name, 'Nabil');
  assert.equal(row.car_cost, null);
  assert.throws(() => dataset('Tanggal,Cash\n2026-12-01,1'), /Kolom wajib/);
  assert.throws(() => dataset(october.replace('10/10/2026', '31/02/2026')), /Tanggal/);
  assert.throws(() => dataset(october.replace('25000', 'bukan angka')), /tidak valid/);
  assert.throws(() => preprocessDataset('rusak.xlsx', Buffer.from('data')), /tidak bisa dibaca/);
});

test('Pratinjau dibatasi 100 baris tanpa memotong KPI', () => {
  const rows = Array.from({ length: 105 }, (_, i) => '01/12/2026;;id' + i + ';A;100;10;90;;Jasa Antar;;;');
  const data = analyzeDatasets([dataset([header, ...rows].join('\n'))]);
  assert.equal(data.records.length, 100);
  assert.equal(data.kpi.operational.total_completed_orders, 105);
  const last = analyzeDatasets([dataset([header, ...rows].join('\n'))], { page: 11, page_size: 10 });
  assert.equal(last.total_pages, 11);
  assert.equal(last.records.length, 5);
  assert.equal(last.records[0].order_id, 'id100');
  assert.deepEqual(last.kpi, data.kpi);
});

test('Hanya admin bisa menggabungkan atau mengganti file. Unggahan gagal mempertahankan data aktif', async (t) => {
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: 'npg_xxxx', JWT_ACCESS_SECRET: randomUUID(), JWT_REFRESH_SECRET: randomUUID() });
  const { default: app } = await import('../src/app.js');
  const { createUser } = await import('../src/services/user.service.js');
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/v1';
  const login = async (portal, phone) => {
    const credentials = { username: portal + 'bisnis', password: randomUUID() };
    await createUser({ ...credentials, role: portal.toUpperCase(), name: 'Uji Bisnis', phone });
    const res = await fetch(url + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...credentials, portal }) });
    return { Authorization: 'Bearer ' + (await res.json()).data.access_token };
  };
  const headers = await login('admin', '081200000001');
  const mitra = await login('mitra', '081200000002');
  const read = async (route) => (await (await fetch(url + route, { headers })).json()).data;
  const upload = async (filename, csv, replace = false) => {
    const body = new FormData();
    body.append('file', new Blob([csv]), filename);
    return fetch(url + '/upload?replace_existing=' + replace, { method: 'POST', headers, body });
  };
  const route = '/admin/analytics/business';
  for (const path of [route, '/datasets', '/upload']) {
    const method = path === '/upload' ? 'POST' : 'GET';
    assert.equal((await fetch(url + path, { method })).status, 401);
    assert.equal((await fetch(url + path, { method, headers: mitra })).status, 403);
  }
  assert.equal((await upload('okt.csv', october)).status, 201);
  assert.equal((await upload('nov.csv', november)).status, 201);
  assert.equal((await read(route)).total_records, 7);
  assert.equal((await read(route + '?page=2&page_size=5')).records.length, 2);
  assert.equal((await fetch(url + route + '?page_size=101', { headers })).status, 400);
  assert.equal((await upload('salah.csv', 'Tanggal,Cash\n1,2', true)).status, 400);
  assert.equal((await read('/datasets')).total_files, 2);
  assert.equal((await upload('okt.csv', october.replace('Rp 25.000', '35000'))).status, 201);
  assert.equal((await read(route + '?month=2026-10')).kpi.financial.total_cash, 95000);
  assert.equal((await fetch(url + route + '?start_date=2026-11-03&end_date=2026-10-01', { headers })).status, 400);
  assert.equal((await upload('gabungan.csv', november, true)).status, 201);
  assert.equal((await read('/datasets')).total_files, 1);
  assert.equal((await read(route)).total_records, 3);
  assert.equal((await read('/admin/analytics')).total_orders, 0);
});

test('Tanggal Oktober lintas tahun tetap terpisah', () => {
  const file = dataset(october.replace('11/10/2026', '11/10/2025'));
  assert.equal(file.records.find(row => row.order_id === 'dss2').period_key, '2025-10');
});
