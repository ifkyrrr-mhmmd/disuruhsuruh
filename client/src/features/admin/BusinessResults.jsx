import React, { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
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

export default function Results({ data, busy, onPage }) {
  const { charts, records, kpi, total_records, missing_dates, page, page_size, total_pages } = data;
  const services = charts.service_distribution;
  const serviceTotal = services.reduce((total, item) => total + item.orders, 0);
  return (
    <>
      {!!missing_dates && <p role="status" className="text-xs text-stone-600">{number(missing_dates)} baris tanpa tanggal masuk rekap bulanan dan dikecualikan dari tren serta filter tanggal.</p>}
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className={heading}>Pratinjau transaksi</h3>
          <nav aria-label="Halaman transaksi" className="flex items-center gap-2 text-xs">
            <span aria-live="polite" className="mr-1 tabular-nums text-stone-600">
              {number((page - 1) * page_size + 1)}-{number((page - 1) * page_size + records.length)} dari {number(total_records)}
            </span>
            {[-1, 1].map(step => (
              <button key={step} type="button" className="ds-icon disabled:opacity-35"
                aria-label={step < 0 ? 'Halaman sebelumnya' : 'Halaman berikutnya'}
                disabled={busy || page + step < 1 || page + step > total_pages}
                onClick={() => onPage(page + step)}>
                {step < 0 ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            ))}
          </nav>
        </div>
        <div key={page} className="mt-3 divide-y divide-stone-100 text-xs">
          {records.map((row, index) => (
            <details key={index} className="group">
              <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[1fr_1fr_1fr_auto] lg:grid-cols-[1fr_1.2fr_1fr_1fr_auto]">
                <span className="min-w-0 break-words font-bold">{row.order_id}
                  <span className="mt-1 block font-normal text-stone-500">{row.order_date || row.month}</span>
                </span>
                <span className="col-start-1 row-start-2 break-words sm:col-auto sm:row-auto">{row.service_type === 'Cancel' ? 'Dibatalkan' : row.service_type}</span>
                <span className="hidden break-words text-stone-600 lg:block">{row.staff_name || '-'}</span>
                <b className="text-right tabular-nums">{formatRupiah(row.cash)}</b>
                <ChevronRight className="text-stone-400 group-open:rotate-90" size={16} />
              </summary>
              <dl className="mb-3 grid gap-3 rounded-xl bg-stone-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['month', 'Periode'], ['customer_id', 'Pelanggan'], ['staff_name', 'Petugas'],
                  ...moneyColumns.slice(1), ['pickup_area', 'Pengambilan'], ['delivery_area', 'Pengantaran'],
                ].map(([key, title, format]) => (
                  <div key={key} className="min-w-0 break-words">
                    <dt className="text-stone-500">{title}</dt>
                    <dd className="mt-1 font-semibold">{format ? format(row[key]) : row[key] || '-'}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
