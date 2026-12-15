import React, { useState } from 'react';
import { CalendarDays, Lightbulb, MapPin } from 'lucide-react';
import { formatRupiah } from '../../lib/utils';
import { Choice } from './Controls';

export const panel = 'min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5';
export const heading = 'text-sm font-extrabold text-charcoal-900';
export const number = (value) => value.toLocaleString('id-ID', { maximumFractionDigits: 2 });
const shortDate = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Metrics({ kpi }) {
  const { operational: op, financial: money } = kpi;
  const stats = [
    ['Pesanan selesai', op.total_completed_orders, number(op.avg_staff_per_order) + ' penugasan per pesanan'],
    ['Pesanan batal', op.total_cancel_orders, number(op.cancel_rate_pct) + '% dari total pesanan'],
    ['Penugasan', op.total_staff_assignments, number(op.active_staff) + ' petugas aktif'],
    ['Pelanggan unik', op.total_customers_all, number(op.total_customers_completed) + ' dengan pesanan selesai'],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([title, value, caption]) => (
          <div key={title} className={panel}>
            <dt className="text-xs font-bold text-stone-600">{title}</dt>
            <dd className="mt-1 text-2xl font-black tabular-nums text-charcoal-900">{number(value)}</dd>
            <dd className="mt-1 text-[11px] text-stone-500">{caption}</dd>
          </div>
        ))}
      </dl>
      <section className={panel}>
        <h3 className={heading}>Keuangan pesanan selesai</h3>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Kas', money.total_cash], ['Potongan admin', money.total_admin_fee],
            ['Pembayaran petugas', money.total_freelancer_payment], ['Biaya mobil', money.total_car_cost],
          ].map(([title, amount]) => (
            <div key={title} className="border-l-2 border-brand-200 pl-3">
              <dt className="text-xs text-stone-600">{title}</dt>
              <dd className="mt-1 break-words text-lg font-extrabold tabular-nums">{formatRupiah(amount)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

function DailyTrend({ days }) {
  const [metric, setMetric] = useState('orders');
  const [active, setActive] = useState(null);
  const day = days.find((item) => item.date === active) || days[0];
  const max = Math.max(1, ...days.map((item) => item[metric]));
  const caption = (item) => shortDate(item.date) + ' ' + item.date.slice(0, 4) + ' · ' + number(item.orders) + ' pesanan · ' + formatRupiah(item.cash);
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading + ' flex items-center gap-2'}><CalendarDays size={16} className="text-brand-600" /> Tren harian</h3>
        <Choice label="Metrik tren harian" value={metric} onChange={setMetric}
          options={{ orders: 'Pesanan selesai', cash: 'Kas' }} />
      </div>
      {!day ? <p className="mt-4 text-xs text-stone-500">Belum ada pesanan selesai dengan tanggal.</p> : (
        <>
          <p className="mt-3 text-xs font-semibold text-stone-600">{caption(day)}</p>
          <div className="mt-3 flex items-end gap-1 overflow-x-auto px-3 pb-2 pt-1">
            {days.map((item, index) => (
              <button key={item.date} type="button" aria-label={caption(item)} title={caption(item)}
                onFocus={() => setActive(item.date)} onMouseEnter={() => setActive(item.date)} onClick={() => setActive(item.date)}
                className="flex min-w-[12px] flex-1 flex-col items-center gap-1 rounded-md text-[10px] font-semibold text-stone-600 focus-visible:outline-brand-700">
                <span className="flex h-32 w-full max-w-10 items-end rounded-t bg-stone-50">
                  <span className={'ds-business-bar w-full rounded-t ' + (item === day ? 'bg-brand-600' : 'bg-orange-300')}
                    style={{ height: (item[metric] / max) * 100 + '%' }} />
                </span>
                <span className="h-4 whitespace-nowrap">{index % Math.max(4, Math.ceil(days.length / 6)) === 0 ? shortDate(item.date) : ''}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function DataTable({ label, columns, rows }) {
  return (
    <div className="mt-3 max-h-96 overflow-auto" tabIndex={0} role="region" aria-label={label}>
      <table aria-label={label} className="w-full whitespace-nowrap text-left text-xs tabular-nums">
        <thead className="sticky top-0 z-10 bg-stone-50 text-stone-600">
          <tr>{columns.map(([key, title, format]) => (
            <th key={key} scope="col" className={'p-3 first:sticky first:left-0 first:bg-stone-50 ' + (format ? 'text-right' : '')}>{title}</th>
          ))}</tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((row, index) => (
            <tr key={index} className="hover:bg-brand-50/50">
              {columns.map(([key, , format]) => (
                <td key={key} className={'p-3 first:sticky first:left-0 first:bg-white ' + (format ? 'text-right font-semibold' : '')}>
                  {row[key] == null ? '-' : format ? format(row[key]) : row[key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const moneyColumns = [
  ['cash', 'Kas', formatRupiah], ['admin_fee', 'Potongan admin', formatRupiah],
  ['freelancer_payment', 'Pembayaran petugas', formatRupiah], ['car_cost', 'Biaya mobil', formatRupiah],
];
const counts = [['orders', 'Pesanan', number], ['assignments', 'Penugasan', number]];

export default function Results({ data }) {
  const { charts, records, kpi, total_records, missing_dates, business_insights } = data;
  const services = charts.service_distribution;
  const serviceTotal = services.reduce((total, item) => total + item.orders, 0);
  return (
    <>
      <div className="text-xs leading-relaxed text-stone-600" role="status">
        {number(total_records)} baris transaksi. Setiap pesanan dihitung sekali per bulan meski melibatkan beberapa petugas.
        {!!missing_dates && <p>{number(missing_dates)} baris tanpa tanggal masuk rekap bulanan dan dikecualikan dari tren serta filter tanggal.</p>}
      </div>
      <Metrics kpi={kpi} />
      <div className="grid gap-4 lg:grid-cols-2">
        <DailyTrend days={charts.daily_trend} />
        <section className={panel}>
          <h3 className={heading}>Pesanan selesai per layanan</h3>
          {services.map((item) => {
            const share = 100 * item.orders / serviceTotal;
            return (
              <div className="mt-4" key={item.service_type}>
                <div className="mb-1 flex justify-between gap-2 text-xs">
                  <span className="min-w-0 break-words font-semibold">{item.service_type}</span>
                  <span className="shrink-0">{number(item.orders)} · {number(share)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                  <div className="ds-business-share h-full rounded-full bg-brand-500" style={{ width: share + '%' }} />
                </div>
              </div>
            );
          })}
          {serviceTotal > kpi.operational.total_completed_orders && (
            <p className="mt-3 text-xs text-stone-500">Pesanan dengan beberapa layanan dihitung sekali di setiap layanan terkait.</p>
          )}
          {!services.length && <p className="mt-4 text-xs text-stone-500">Belum ada pesanan selesai.</p>}
        </section>
      </div>
      <section className="rounded-2xl border border-orange-100 bg-brand-50 p-5">
        <h3 className={heading + ' flex items-center gap-2'}><Lightbulb size={17} className="text-brand-700" /> Temuan bisnis</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-stone-700 marker:text-brand-600">
          {business_insights.map((insight) => <li key={insight}>{insight}</li>)}
        </ul>
      </section>
      {services.length > 0 && (
        <section className={panel}>
          <h3 className={heading}>Perbandingan bulanan</h3>
          <p className="mt-1 text-xs text-stone-500 lg:hidden">Geser tabel ke samping untuk melihat kolom lainnya.</p>
          <DataTable label="Perbandingan bulanan" columns={[['month', 'Bulan'], ...counts, ...moneyColumns]} rows={charts.monthly_comparison} />
          <h3 className={heading + ' mt-6'}>Rincian per layanan</h3>
          <DataTable label="Rincian per layanan" columns={[['service_type', 'Layanan'], ...counts, ...moneyColumns]} rows={services} />
        </section>
      )}
      {!!charts.top_staff.length && (
        <section className={panel}>
          <h3 className={heading}>Petugas dengan penugasan terbanyak</h3>
          <DataTable label="Penugasan petugas" columns={[['staff_name', 'Petugas'], ...counts, moneyColumns[0], moneyColumns[2]]} rows={charts.top_staff} />
        </section>
      )}
      <div className="grid gap-4 empty:hidden sm:grid-cols-2">
        {Object.entries(charts.top_areas).map(([key, areas]) => areas.length > 0 && (
          <section key={key} className={panel}>
            <h3 className={heading + ' flex items-center gap-2'}>
              <MapPin size={15} className="text-brand-600" /> Wilayah {key === 'pickup' ? 'pengambilan' : 'pengantaran'} teratas
            </h3>
            {areas.map((item) => (
              <div className="mt-3 flex justify-between gap-3 text-xs" key={item.area}>
                <span className="min-w-0 break-words">{item.area}</span><b>{number(item.count)} pesanan</b>
              </div>
            ))}
          </section>
        ))}
      </div>
      <section className={panel}>
        <h3 className={heading}>Pratinjau transaksi</h3>
        <p className="mt-1 text-xs text-stone-500">Menampilkan {records.length} dari {number(total_records)} baris, termasuk pembatalan. Geser tabel untuk melihat kolom lainnya.</p>
        <DataTable label="Pratinjau transaksi" rows={records} columns={[
          ['order_date', 'Tanggal'], ['month', 'Periode'], ['order_id', 'ID order'], ['customer_id', 'Pelanggan'],
          ['staff_name', 'Petugas'], ['service_type', 'Layanan'], ...moneyColumns,
          ['pickup_area', 'Pengambilan'], ['delivery_area', 'Pengantaran'],
        ]} />
      </section>
    </>
  );
}
