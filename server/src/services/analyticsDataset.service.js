import AdmZip from 'adm-zip';
import { SaxesParser } from 'saxes';
import parseCsv from 'csv-parse/lib/sync.js';
import { ClientError } from '../exceptions/index.js';

const columns = {
  order_date: ['Tanggal'], order_id: ['ID Order'], customer_id: ['Cust', 'ID Cust'],
  staff_name: ['Petugas'], cash: ['Cash'], admin_fee: ['Potongan Admin'],
  freelancer_payment: ['Uang Freelence', 'Uang Freelance', 'Uang Freelancer'],
  car_cost: ['Biaya Mobil'], service_type: ['Jenis Jasa', 'Keterangan'], detail: ['Detail'],
  pickup_area: ['Daerah Pengambilan'], stopover_area: ['Daerah Singgahan'],
  delivery_area: ['Daerah Pengantaran'],
};
const required = ['order_date', 'order_id', 'staff_name', 'cash', 'admin_fee', 'freelancer_payment', 'service_type'];
const staffAliases = new Map([
  ['-nicky', 'Nicky'], ['nabill', 'Nabil'], ['ridho a', 'Ridho Aditia'],
  ['samrida', 'Samrida'], ['yusril', 'Yusril'], ['trtiono', 'Triono'],
]);
const maxRows = 10000;
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().replace(/^[-–—]$/, '') || null;
const header = (value) => String(value).toLowerCase().replace(/[\s_.-]/g, '');
const title = (value) => value?.toLowerCase().replace(/\b[a-z]/g, (char) => char.toUpperCase()) ?? null;
export const monthLabel = (key) => new Date(key + '-01T00:00:00Z')
  .toLocaleDateString('id-ID', { year: 'numeric', month: 'long', timeZone: 'UTC' });

// Baca nilai sel di lembar pertama, termasuk string bersama dan hasil rumus yang tersimpan.
function readExcel(buffer) {
  const zip = new AdmZip(buffer);
  const entries = zip.getEntries();
  if (entries.length > 1000 || entries.reduce((sum, entry) => sum + entry.header.size, 0) > 32 * 1024 * 1024) {
    throw new ClientError('Isi file Excel terlalu besar. Pisahkan data per bulan.');
  }
  const parse = (name, onOpen, onClose) => {
    const entry = zip.getEntry(name);
    if (!entry?.header.size) throw new ClientError('Struktur file XLSX tidak lengkap.');
    const parser = new SaxesParser();
    let text = '';
    parser.on('doctype', () => { throw new ClientError('Format XML tidak didukung.'); });
    parser.on('opentag', ({ local, name, attributes }) => {
      text = '';
      onOpen(local || name.split(':').pop(), attributes);
    });
    parser.on('text', (part) => { text += part; });
    parser.on('closetag', ({ name }) => onClose(name.split(':').pop(), text));
    parser.write(entry.getData().toString('utf8')).close();
  };

  const strings = [];
  let value = '';
  if (zip.getEntry('xl/sharedStrings.xml')) {
    parse('xl/sharedStrings.xml', (tag) => {
      if (tag === 'si') value = '';
    }, (tag, text) => {
      if (tag === 't') value += text;
      if (tag === 'si') strings.push(value);
    });
  }
  // Urutan lembar pada workbook bisa berbeda dari urutan berkas di dalam ZIP.
  let firstId, sheet;
  parse('xl/workbook.xml', (tag, attr) => {
    if (tag === 'sheet' && !firstId) firstId = attr['r:id'];
  }, () => {});
  parse('xl/_rels/workbook.xml.rels', (tag, attr) => {
    if (tag === 'Relationship' && firstId && attr.Id === firstId) {
      sheet = attr.Target.startsWith('/') ? attr.Target.slice(1) : 'xl/' + attr.Target;
    }
  }, () => {});
  if (!sheet?.startsWith('xl/worksheets/')) throw new ClientError('Lembar transaksi tidak ditemukan.');

  const rows = [];
  let row, col, type;
  parse(sheet, (tag, attr) => {
    if (tag === 'row') row = [];
    if (tag === 'c') {
      type = attr.t;
      const letters = attr.r?.match(/^[A-Z]+/)?.[0];
      col = letters ? [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
      value = '';
    }
  }, (tag, text) => {
    if (tag === 'v' || tag === 't') value += text;
    if (tag === 'c' && col < 128) row[col] = type === 's' ? strings[Number(value)] : value;
    if (tag === 'row' && row.some(clean)) {
      if (rows.length > maxRows) throw new ClientError('Maksimal 10.000 baris transaksi per file.');
      rows.push(row);
    }
  });
  return rows;
}

function readFile(filename, buffer) {
  try {
    if (/\.xlsx$/i.test(filename)) return readExcel(buffer);
    if (!/\.csv$/i.test(filename)) throw new ClientError('Unggah file CSV atau XLSX.');
    const raw = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const first = raw.trimStart().split(/\r?\n/, 1)[0];
    const delimiter = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    return parseCsv(raw, { delimiter, skip_empty_lines: true, relax_column_count: true, trim: true,
      max_record_size: 16384, to: maxRows + 2 });
  } catch (error) {
    if (error instanceof ClientError) throw error;
    throw new ClientError('File tidak bisa dibaca. Periksa format CSV atau XLSX dan pastikan file tidak terkunci.');
  }
}

function parseDate(value, line) {
  if (!value) return null;
  // Excel menyimpan tanggal sebagai jumlah hari sejak 30 Desember 1899.
  if (/^\d{5}(\.\d+)?$/.test(value)) {
    return new Date((Math.floor(Number(value)) - 25569) * 86400000).toISOString().slice(0, 10);
  }
  const match = value.match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})(?:[T ]\d{1,2}:\d{2}.*)?$/);
  if (match) {
    const [, a, month, b] = match;
    const [year, day] = a.length === 4 ? [a, b] : [b.length === 2 ? '20' + b : b, a];
    const iso = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
    const date = new Date(iso + 'T00:00:00Z');
    if (Number.isFinite(+date) && date.toISOString().startsWith(iso + 'T')) return iso;
  }
  throw new ClientError('Tanggal pada baris ' + line + ' tidak valid. Gunakan DD/MM/YYYY atau YYYY-MM-DD.');
}

function amount(value, field, line) {
  if (!value) return null;
  let raw = value.replace(/^rp\.?/i, '').replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw)) raw = raw.replace(/\./g, '');
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(raw)) raw = raw.replace(/,/g, '');
  raw = raw.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) > 1e12) {
    throw new ClientError(columns[field][0] + ' pada baris ' + line + ' tidak valid.');
  }
  return Number(raw);
}

export function preprocessDataset(filename, buffer) {
  const [names, ...rows] = readFile(filename, buffer);
  if (!names || !rows.length) throw new ClientError('File belum berisi transaksi.');
  if (rows.length > maxRows) throw new ClientError('Maksimal 10.000 baris transaksi per file.');
  const keys = names.map(header);
  const indexes = Object.entries(columns).map(([key, aliases]) => {
    const matches = [key, ...aliases].map(header);
    return [key, keys.findIndex((name) => matches.includes(name))];
  });
  const missing = indexes.filter(([key, index]) => required.includes(key) && index < 0);
  if (missing.length) throw new ClientError('Kolom wajib belum ada: ' + missing.map(([key]) => columns[key][0]).join(', '));

  const records = [];
  const periods = new Map();
  for (const [index, cells] of rows.entries()) {
    const line = index + 2;
    const row = Object.fromEntries(indexes.map(([key, i]) => [key, clean(cells[i])]));
    if (!Object.values(row).some(Boolean)) continue;
    if (!row.order_id) throw new ClientError('ID Order pada baris ' + line + ' belum diisi.');
    row.order_date = parseDate(row.order_date, line);
    row.period_key = row.order_date?.slice(0, 7);
    if (row.period_key) periods.set(row.period_key, (periods.get(row.period_key) || 0) + 1);
    row.customer_id = row.customer_id?.toUpperCase() ?? null;
    row.staff_name = staffAliases.get(row.staff_name?.toLowerCase()) ?? row.staff_name;
    for (const field of ['cash', 'admin_fee', 'freelancer_payment', 'car_cost']) {
      row[field] = amount(row[field], field, line);
    }
    for (const field of ['service_type', 'pickup_area', 'stopover_area', 'delivery_area']) row[field] = title(row[field]);
    if (!row.service_type) row.service_type = 'Tidak Diketahui';
    if (row.service_type === 'Jasa Perbaikan') row.service_type = 'Jasa Lainnya';
    row.is_cancel = row.service_type === 'Cancel';
    records.push(row);
  }

  if (!periods.size) throw new ClientError('Minimal satu tanggal transaksi diperlukan untuk menentukan bulan data.');
  // Koreksi khusus lembar Oktober 2026 yang sebagian tanggalnya salah tahun.
  if (periods.size === 2 && periods.get('2026-10') > periods.get('2025-10')) {
    periods.set('2026-10', periods.get('2026-10') + periods.get('2025-10'));
    periods.delete('2025-10');
    for (const row of records) {
      if (row.period_key !== '2025-10') continue;
      row.order_date = '2026' + row.order_date.slice(4);
      row.period_key = '2026-10';
    }
  }
  const majority = [...periods].sort((a, b) => b[1] - a[1])[0][0];
  for (const row of records) {
    row.is_missing_date = !row.order_date;
    row.period_key ||= majority;
    row.unique_order_key = row.period_key + '_' + row.order_id;
  }
  return distinctRows(records);
}

// ID yang sama dengan petugas berbeda tetap merupakan dua penugasan.
export function distinctRows(records) {
  return [...new Map(records.map((row) => [JSON.stringify(row), row])).values()];
}
