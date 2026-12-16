import { ClientError } from '../exceptions/index.js';
import { distinctRows, monthLabel } from './analyticsDataset.service.js';

const unique = (values) => [...new Set(values.filter(Boolean))].sort();
const customers = (rows) => unique(rows.map((r) => r.customer_id)).length;
const orders = (rows) => new Set(rows.map((r) => r.unique_order_key)).size;
const round = (num) => Math.round(num * 100) / 100;
const sum = (rows, field) => round(rows.reduce((n, r) => n + (r[field] ?? 0), 0));
const amounts = (rows) => ({
  cash: sum(rows, 'cash'), admin_fee: sum(rows, 'admin_fee'),
  freelancer_payment: sum(rows, 'freelancer_payment'), car_cost: sum(rows, 'car_cost'),
});

function group(rows, key, summarize) {
  const groups = new Map();
  for (const row of rows) {
    const value = row[key];
    if (!value) continue;
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(row);
  }
  return [...groups].map(([value, items]) => summarize(value, items));
}

function summarize(rows) {
  const done = rows.filter((r) => !r.is_cancel);
  const completed = orders(done);
  const cancelled = orders(rows.filter((r) => r.is_cancel));
  const money = amounts(done);
  const operational = {
    total_completed_orders: completed, total_cancel_orders: cancelled,
    cancel_rate_pct: round(cancelled * 100 / (completed + cancelled || 1)),
    total_staff_assignments: done.length,
    active_staff: unique(done.map((r) => r.staff_name)).length,
    avg_staff_per_order: round(done.length / (completed || 1)),
    total_customers_all: customers(rows), total_customers_completed: customers(done),
  };
  const financial = {
    total_cash: money.cash, total_admin_fee: money.admin_fee,
    total_freelancer_payment: money.freelancer_payment, total_car_cost: money.car_cost,
  };
  const areas = (key) => group(done, key, (area, items) => ({ area, count: orders(items) }))
    .sort((a, b) => b.count - a.count).slice(0, 5);
  const charts = {
    daily_trend: group(done, 'order_date', (date, items) => ({
      date, orders: orders(items), assignments: items.length, cash: sum(items, 'cash'),
    })).sort((a, b) => a.date.localeCompare(b.date)),
    monthly_comparison: group(done, 'period_key', (period_key, items) => ({
      period_key, month: monthLabel(period_key), orders: orders(items), assignments: items.length, ...amounts(items),
    })).sort((a, b) => a.period_key.localeCompare(b.period_key)),
    service_distribution: group(done, 'service_type', (service_type, items) => ({
      service_type, orders: orders(items), assignments: items.length, ...amounts(items),
    })).sort((a, b) => b.orders - a.orders),
    top_staff: group(done, 'staff_name', (staff_name, items) => ({
      staff_name, assignments: items.length, orders: orders(items),
      cash: sum(items, 'cash'), freelancer_payment: sum(items, 'freelancer_payment'),
    })).sort((a, b) => b.assignments - a.assignments).slice(0, 10),
    top_areas: { pickup: areas('pickup_area'), delivery: areas('delivery_area') },
  };
  return { kpi: { operational, financial }, charts, business_insights: insights(operational, charts) };
}

function insights(kpi, charts) {
  const { service_distribution: services, daily_trend, monthly_comparison: months, top_staff } = charts;
  if (!kpi.total_completed_orders) return kpi.total_cancel_orders ? ['Semua pesanan pada pilihan ini dibatalkan.'] : [];
  const popular = services[0];
  const largest = [...services].sort((a, b) => b.cash - a.cash)[0];
  const busiest = [...daily_trend].sort((a, b) => b.orders - a.orders)[0];
  const facts = [
    `${popular.service_type} paling sering dipesan dengan ${popular.orders} pesanan selesai.`,
    `${kpi.total_cancel_orders} pesanan dibatalkan (${kpi.cancel_rate_pct.toLocaleString('id-ID')}%).`,
  ];
  if (largest.cash) facts.push(`${largest.service_type} mencatat kas tertinggi sebesar Rp${largest.cash.toLocaleString('id-ID')}.`);
  if (busiest) {
    const day = new Date(busiest.date).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
    facts.push(`Hari tersibuk jatuh pada ${day} dengan ${busiest.orders} pesanan selesai.`);
  }
  if (months.length > 1) {
    const [prev, last] = months.slice(-2);
    const delta = last.orders - prev.orders;
    const change = delta ? (delta > 0 ? 'naik ' : 'turun ') + Math.abs(delta) : 'tetap';
    facts.push(`Jumlah pesanan selesai pada ${last.month} ${change} dibanding ${prev.month} (${prev.orders} menjadi ${last.orders}).`);
  } else if (top_staff.length) {
    facts.push(`${top_staff[0].staff_name} menerima penugasan terbanyak, yaitu ${top_staff[0].assignments} kali.`);
  }
  return facts;
}

export function analyzeDatasets(files, filters = {}) {
  const { month, start_date, end_date, service_type, staff_name, area } = filters;
  if (start_date && end_date && start_date > end_date) {
    throw new ClientError('Tanggal awal tidak boleh melewati tanggal akhir.');
  }
  const all = distinctRows(files.flatMap((file) => file.records));
  const dates = unique(all.map((r) => r.order_date));
  const areas = (row) => [row.pickup_area, row.stopover_area, row.delivery_area];
  const months = new Map(unique(all.map((r) => r.period_key)).map((key) => [key, monthLabel(key)]));
  const rows = all.filter((r) =>
    (!month || r.period_key === month || months.get(r.period_key) === month) &&
    (!start_date || (r.order_date && r.order_date >= start_date)) &&
    (!end_date || (r.order_date && r.order_date <= end_date)) &&
    (!service_type || r.service_type === service_type) &&
    (!staff_name || r.staff_name === staff_name) &&
    (!area || areas(r).includes(area))
  );
  const summary = summarize(rows);
  const pageSize = filters.page_size ?? 100;
  const pages = Math.ceil(rows.length / pageSize);
  const page = Math.min(filters.page ?? 1, pages || 1);
  const start = (page - 1) * pageSize;
  return {
    status: rows.length ? 'success' : 'empty',
    message: rows.length ? null : 'Tidak ada transaksi yang sesuai dengan filter.',
    total_records: rows.length,
    missing_dates: rows.filter((r) => r.is_missing_date).length,
    ...summary,
    overview_kpi: summary.kpi,
    filter_options: {
      months: [...months.values()], service_types: unique(all.map((r) => r.service_type)),
      staff_names: unique(all.map((r) => r.staff_name)), areas: unique(all.flatMap(areas)),
      date_range: { min_date: dates[0] ?? null, max_date: dates.at(-1) ?? null },
    },
    page, page_size: pageSize, total_pages: pages,
    records: rows.slice(start, start + pageSize).map((r) => ({ ...r, month: months.get(r.period_key) })),
  };
}
