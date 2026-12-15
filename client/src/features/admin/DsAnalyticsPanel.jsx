import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Star } from 'lucide-react';
import { formatRupiah } from '../../lib/utils';
import { Choice, Filters, dateParams, services, useReport } from './Controls';

const BusinessAnalyticsPanel = React.lazy(() => import('./BusinessAnalyticsPanel'));

const colors = ['#f36519', '#293953', '#fbb654', '#61aaa6', '#a3a9b4'];
const short = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
const tick = { fontSize: 11, fill: '#737881' };
const axis = { tick, axisLine: false, tickLine: false };
const entry = (key, label) => ({ key, label, count: 0, revenue: 0 });

// The server has already converted timestamps to WITA. Advance calendar buckets in UTC.
function series(rows, range) {
  const start = new Date(range.from || rows[0].stamp.slice(0, 10));
  const end = new Date(range.to || rows.at(-1).stamp.slice(0, 10));
  const days = (end - start) / 86400000;
  const size = days > 730 ? 4 : days > 60 ? 7 : days > 0 ? 10 : 13;
  const points = new Map();
  if (size === 4) start.setUTCMonth(0, 1);
  if (size === 7) start.setUTCDate(1);
  do {
    const date = start.toISOString().slice(0, 10);
    const label = start.toLocaleDateString('id-ID', {
      timeZone: 'UTC',
      ...(size === 4
        ? { year: 'numeric' }
        : size === 7
          ? { month: 'short', year: '2-digit' }
          : { day: 'numeric', month: 'short' }),
    });
    if (size === 13) {
      for (let hour = 0; hour < 24; hour++) {
        const h = String(hour).padStart(2, '0');
        points.set(date + ' ' + h, entry(date + ' ' + h, h + ':00'));
      }
    } else points.set(date.slice(0, size), entry(date.slice(0, size), label));
    if (size === 4) start.setUTCFullYear(start.getUTCFullYear() + 1);
    else if (size === 7) start.setUTCMonth(start.getUTCMonth() + 1);
    else start.setUTCDate(start.getUTCDate() + 1);
  } while (start <= end);
  for (const row of rows) {
    const item = points.get(row.stamp.slice(0, size));
    if (item) {
      item.count += row.count;
      item.revenue += row.revenue;
    }
  }
  return [...points.values()];
}

function Bars({ items }) {
  const max = Math.max(...items.map((i) => i[1]), 1);
  return (
    <div className="space-y-4">
      {items.map(([name, n], i) => (
        <div key={name}>
          <div className="mb-2 flex justify-between gap-2 text-xs">
            <span>{name}</span>
            <b>{n}</b>
          </div>
          <div className="ds-track">
            <div style={{ width: (n / max) * 100 + '%', background: colors[i % colors.length] }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Trend({ rows, range }) {
  const [key, set] = useState('count');
  const money = key === 'revenue';
  return (
    <section className="ds-panel">
      <div className="ds-title mb-5">
        <h2>Tren {money ? 'pendapatan' : 'pesanan'}</h2>
        <div className="ds-pills">
          {[
            ['count', 'Pesanan'],
            ['revenue', 'Pendapatan'],
          ].map(([k, name]) => (
            <button key={k} aria-pressed={key === k} onClick={() => set(k)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={218}>
        <AreaChart data={series(rows, range)} margin={{ top: 6, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="ds-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors[0]} stopOpacity=".24" />
              <stop offset="100%" stopColor={colors[0]} stopOpacity=".01" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 5" vertical={false} stroke="#e8e9eb" />
          <XAxis {...axis} dataKey="label" minTickGap={22} tickMargin={10} />
          <YAxis
            {...axis}
            allowDecimals={false}
            width={money ? 56 : 28}
            tickFormatter={(x) => short.format(x)}
          />
          <Tooltip formatter={(v) => [money ? formatRupiah(v) : v, money ? 'Pendapatan' : 'Pesanan']} />
          <Area
            type="linear"
            dataKey={key}
            stroke={colors[0]}
            strokeWidth={2.5}
            fill="url(#ds-area)"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  );
}

function RollingValue({ value }) {
  const [amount, scale] = String(value).split(' / ');
  return (
    <strong>
      <span>
        {Array.from(amount, (char, index) =>
          /[1-9]/.test(char) ? (
            <span key={index} className="ds-digit">
              <span>
                <span aria-hidden="true">{Array.from({ length: Number(char) }, (_, n) => n).join('\n')}</span>
                {char}
              </span>
            </span>
          ) : char,
        )}
        {scale && ` / ${scale}`}
      </span>
    </strong>
  );
}

function Charts({ data: d, range, onReviews }) {
  const r = d.reviews;
  const districts = d.by_district.filter((s) => s.district !== 'Belum tercatat');
  const unrecorded = d.by_district.find((s) => s.district === 'Belum tercatat');
  const ratings = [
    ['Positif', r.positive, '#268064'],
    ['Negatif', r.negative, '#ca4747'],
    ['Hanya bintang', r.stars_only, '#eda624'],
  ];
  const servicesData = d.by_service.map((s) => ({
    name: services[s.service_type] || s.service_type,
    count: s.count,
  }));
  return (
    <>
      <div className="ds-grid">
        {[
          ['Total pesanan', d.total_orders],
          ['Pesanan selesai', d.completed],
          ['Pendapatan', formatRupiah(d.revenue)],
          ['Rata-rata rating', r.count ? r.average_rating.toLocaleString('id-ID') + ' / 5' : '—'],
        ].map(([label, value]) => (
          <div className="ds-stat" key={label}>
            <span>{label}</span>
            <RollingValue value={value} />
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Trend rows={d.trend} range={range} />
        <section className="ds-panel">
          <h2>Pesanan per layanan</h2>
          <div className="relative my-2">
            <ResponsiveContainer width="100%" height={140}>
              <PieChart>
                <Pie
                  data={servicesData}
                  dataKey="count"
                  innerRadius={49}
                  outerRadius={67}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {servicesData.map(({ name }, i) => (
                    <Cell fill={colors[i % colors.length]} key={name} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <b className="pointer-events-none absolute inset-0 grid place-items-center text-xl">
              {d.total_orders}
            </b>
          </div>
          {servicesData.map(({ name, count }, i) => (
            <div key={name} className="ds-row">
              <i style={{ background: colors[i % colors.length] }} />
              {name}
              <b>{count}</b>
            </div>
          ))}
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="ds-panel">
          <h2 className="mb-5">
            Jam pemesanan <small>WITA</small>
          </h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={d.by_hour} margin={{ top: 5, right: 14 }}>
              <CartesianGrid vertical={false} strokeDasharray="4 5" />
              <XAxis {...axis} dataKey="hour" tickFormatter={(s) => s.slice(0, 2)} minTickGap={9} />
              <YAxis {...axis} width={28} allowDecimals={false} />
              <Tooltip />
              <Bar
                dataKey="count"
                name="Pesanan"
                fill={colors[0]}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="ds-panel">
          <h2 className="mb-5">Kecamatan teratas</h2>
          <Bars items={districts.slice(0, 5).map((s) => [s.district, s.count])} />
          {unrecorded && (
            <p className="mt-4 text-xs text-stone-600">{unrecorded.count} pesanan tanpa data kecamatan.</p>
          )}
        </section>
      </div>
      <section className="ds-panel">
        <h2>Penilaian pelanggan</h2>
        <button className="ds-row w-full" onClick={onReviews}>
          <Star size={16} fill="#fbb654" stroke="#cf7510" />
          {r.count} penilaian <b>Lihat semua</b>
          <ArrowUpRight size={15} />
        </button>
        <div className="ds-track my-3">
          {ratings.map(([label, n, color]) => (
            <div key={label} style={{ width: (n / (r.count || 1)) * 100 + '%', background: color }} />
          ))}
        </div>
        {ratings.map(([label, n, color]) => (
          <div key={label} className="ds-row">
            <i style={{ background: color }} />
            {label}
            <b>{n}</b>
          </div>
        ))}
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="ds-panel">
          <h2>Pembayaran lunas</h2>
          {[
            ['COD', 'Tunai'],
            ['QRIS_DIGITAL', 'QRIS'],
          ].map(([method, label]) => (
            <div key={method} className="ds-row">
              {label}
              <b>{d.payments.find((payment) => payment.method === method)?.count ?? 0}</b>
            </div>
          ))}
          <div className="ds-row border-t pt-3">
            Total pesanan lunas<b>{d.paid_count}</b>
          </div>
        </section>
        <section className="ds-panel">
          <h2>Penyesuaian harga</h2>
          <div className="ds-row">
            Pesanan dengan harga berubah<b>{d.adjusted}</b>
          </div>
          <div className="ds-row">
            Pesanan selesai dengan estimasi awal<b>{d.comparable}</b>
          </div>
          <div className="ds-row border-t pt-3">
            Persentase harga berubah
            <b>{d.comparable ? d.pricing_accuracy.adjustment_rate_pct.toLocaleString('id-ID') + '%' : '—'}</b>
          </div>
          {d.adjusted > 0 && (
            <div className="ds-row">
              Rata-rata selisih<b>{formatRupiah(d.difference)}</b>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export default function DsAnalyticsPanel({ onReviews }) {
  return (
    <Tabs defaultValue="website" className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Analitik</h1>
        <TabsList aria-label="Sumber analitik" className="grid w-full grid-cols-2 gap-1 rounded-2xl border bg-white p-1 sm:w-auto">
          <TabsTrigger className="min-h-10 border-transparent px-1 sm:px-4" value="website">Analitik Website</TabsTrigger>
          <TabsTrigger className="min-h-10 border-transparent px-1 sm:px-4" value="business">Analisis Bisnis</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="website"><WebsiteAnalytics onReviews={onReviews} /></TabsContent>
      <TabsContent value="business">
        <React.Suspense fallback={<p role="status">Memuat analisis bisnis…</p>}>
          <BusinessAnalyticsPanel />
        </React.Suspense>
      </TabsContent>
    </Tabs>
  );
}

function WebsiteAnalytics({ onReviews }) {
  const [fields, set] = useState({});
  const range = dateParams(fields);
  const { data, fallback } = useReport('analytics', {
    ...range,
    service: fields.service,
    method: fields.method,
  });
  const change = (key, v) => set((f) => ({ ...f, [key]: v }));
  return (
    <div className="space-y-5">
      <Filters fields={fields} change={change}>
        <Choice
          label="Pembayaran"
          value={fields.method}
          options={{ all: 'Semua pembayaran', COD: 'Tunai', QRIS_DIGITAL: 'QRIS' }}
          onChange={(v) => change('method', v)}
        />
      </Filters>
      {range.from > range.to ? (
        <p role="alert">Periksa urutan tanggal.</p>
      ) : !data ? (
        fallback
      ) : data.total_orders ? (
        <Charts data={data} range={range} onReviews={onReviews} />
      ) : (
        <div className="ds-panel">Belum ada pesanan untuk filter ini.</div>
      )}
    </div>
  );
}
