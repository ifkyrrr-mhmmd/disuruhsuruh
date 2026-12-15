import React, { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Download, FileSpreadsheet, Lightbulb, MapPin, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../../components/ui/Dialog';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';

const panel = 'min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5';
const heading = 'text-sm font-extrabold text-charcoal-900';
const primary = 'rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50';
const field = 'mt-1 block h-10 w-full min-w-0 rounded-lg border border-stone-200 bg-white px-2 text-xs font-medium text-charcoal-900';
const number = (value) => value.toLocaleString('id-ID', { maximumFractionDigits: 2 });
const shortDate = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const template = 'Tanggal,ID Cust,ID Order,Petugas,Cash,Potongan Admin,Uang Freelence,Biaya Mobil,Jenis Jasa,Detail,Daerah Pengambilan,Daerah Singgahan,Daerah Pengantaran\r\n';

function DatasetUpload({ files, onSaved, disabled }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.file.files[0];
    if (!file || file.size > 5 * 1024 * 1024) return setError('Pilih satu file berukuran maksimal 5 MB.');
    const body = new FormData();
    body.append('file', file);
    setError('');
    setSending(true);
    try {
      const { data } = await api.post('/upload', body, {
        portal: 'admin', timeout: 60000, headers: { 'Content-Type': 'multipart/form-data' },
        params: { replace_existing: form.elements.replace?.checked || false },
      });
      setOpen(false);
      onSaved(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!sending) { setError(''); setOpen(value); } }}>
      <DialogTrigger asChild>
        <button disabled={disabled} className={primary + ' inline-flex shrink-0 items-center justify-center gap-2'}>
          <Upload size={15} />{files.length ? 'Kelola file' : 'Unggah transaksi'}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[88dvh] overflow-y-auto" hideClose={sending}>
        <DialogTitle>File transaksi bulanan</DialogTitle>
        <DialogDescription className="mt-2 leading-relaxed">
          Pilih satu CSV atau XLSX, maksimal 5 MB dan 10.000 baris. Letakkan judul kolom pada baris pertama di lembar pertama.
        </DialogDescription>
        {files.length > 0 && (
          <div className="mt-4 max-h-40 overflow-y-auto rounded-xl bg-stone-50 px-3 text-xs">
            <h4 className="pt-3 font-bold">File aktif ({files.length})</h4>
            {files.map((file) => (
              <div key={file.filename} className="border-b border-stone-200 py-2.5 last:border-0">
                <p className="break-all font-semibold">{file.filename}</p>
                <p className="mt-1 text-stone-600">{file.detected_periods.join(', ')} · {number(file.total_valid_rows)} baris · {number(file.size_kb)} KB</p>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={submit} className="mt-4 space-y-4 text-xs">
          <input aria-label="File transaksi" className="block w-full rounded-xl border border-dashed border-stone-300 p-3 file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-bold file:text-brand-700"
            required type="file" name="file" accept=".csv,.xlsx" disabled={sending} />
          <a href={'data:text/csv;charset=utf-8,' + encodeURIComponent(template)} download="format-transaksi.csv"
            className="inline-flex items-center gap-1 font-bold text-brand-700"><Download size={14} />Unduh format CSV</a>
          {files.length > 0 && (
            <div className="space-y-3 leading-relaxed text-stone-600">
              <p>File baru akan digabungkan. Gunakan nama file yang sama untuk mengganti satu file dan mengarsipkan versi lamanya.</p>
              <label className="flex items-start gap-2 font-semibold text-stone-900">
                <input type="checkbox" name="replace" className="mt-0.5 accent-orange-600" disabled={sending} />
                Arsipkan semua file aktif dan gunakan hanya file baru
              </label>
            </div>
          )}
          {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
          <button disabled={sending} className={primary + ' w-full'}>{sending ? 'Memvalidasi file…' : 'Validasi dan simpan'}</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Filters({ options, onApply, loading }) {
  const { months, staff_names, service_types, areas, date_range } = options;
  return (
    <form className={panel} onSubmit={(event) => {
      event.preventDefault();
      onApply(Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value)));
    }}>
      <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-stone-600 md:grid-cols-3 xl:grid-cols-6">
        {[['start_date', 'Dari tanggal'], ['end_date', 'Sampai tanggal']].map(([name, label]) => (
          <label key={name} className="min-w-0">{label}
            <input type="date" name={name} className={field} min={date_range.min_date} max={date_range.max_date} />
          </label>
        ))}
        {[['month', 'Bulan', months], ['service_type', 'Layanan', service_types], ['staff_name', 'Petugas', staff_names], ['area', 'Wilayah', areas]].map(([name, label, items]) => (
          <label key={name} className="min-w-0">{label}
            <select name={name} className={field}>
              <option value="">Semua</option>
              {items.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button className={primary} disabled={loading}>{loading ? 'Memuat…' : 'Terapkan filter'}</button>
        <button type="reset" className="rounded-xl px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100"
          disabled={loading} onClick={() => onApply({})}>Reset</button>
      </div>
    </form>
  );
}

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
        <select aria-label="Metrik tren harian" value={metric} onChange={(event) => setMetric(event.target.value)}
          className="rounded-lg border border-stone-200 bg-white p-2 text-xs font-semibold">
          <option value="orders">Pesanan selesai</option>
          <option value="cash">Kas</option>
        </select>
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
                  <span className={'w-full rounded-t ' + (item === day ? 'bg-brand-600' : 'bg-orange-300')}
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
                  {row[key] == null ? '—' : format ? format(row[key]) : row[key]}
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

function Results({ data }) {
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
                  <div className="h-full rounded-full bg-brand-500" style={{ width: share + '%' }} />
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
                <span>{item.area}</span><b>{number(item.count)} pesanan</b>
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

export default function BusinessAnalyticsPanel() {
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.get('/admin/analytics/business', { params: filters, portal: 'admin', signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) setData(res.data.data); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters]);

  const uploaded = (file) => {
    setNotice(file.filename + ' berhasil disimpan. ' + number(file.total_valid_rows) + ' baris dari ' + file.detected_periods.join(', ') + '.');
    setData(null);
    setFilters({});
  };

  return (
    <div className="min-w-0 space-y-4">
      <section className={panel + ' flex flex-wrap items-center justify-between gap-4'}>
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="shrink-0 text-brand-600" size={22} />
          <div>
            <h2 className={heading}>Analisis bisnis</h2>
            <p className="mt-1 text-xs text-stone-600">
              {data?.total_files ? data.total_files + ' file aktif. ' : ''}Hanya transaksi dari file yang diunggah.
            </p>
          </div>
        </div>
        {data && <DatasetUpload files={data.files} onSaved={uploaded} disabled={loading} />}
      </section>
      {notice && <p role="status" className="flex items-center gap-2 break-all rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
        <CheckCircle2 size={16} className="shrink-0" />{notice}
      </p>}
      {error && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-xs text-rose-800">
        {error} {data && 'Hasil sebelumnya masih ditampilkan.'}
        <button className="ml-2 font-bold underline" onClick={() => setFilters({ ...filters })}>Coba lagi</button>
      </div>}
      {loading && !data && <p role="status" className="py-8 text-center text-xs">Memuat transaksi…</p>}
      {data?.total_files === 0 && (
        <section className={panel + ' py-10 text-center'}>
          <FileSpreadsheet aria-hidden="true" size={36} className="mx-auto mb-4 text-brand-600" />
          <h3 className={heading}>Mulai dengan laporan bulanan</h3>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-stone-600">
            Unggah file CSV atau XLSX untuk melihat tren pesanan, kas, layanan, dan aktivitas petugas.
            Gunakan satu baris per penugasan dan ulangi ID order jika ada beberapa petugas.
          </p>
          <a href={'data:text/csv;charset=utf-8,' + encodeURIComponent(template)} download="format-transaksi.csv"
            className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-brand-700"><Download size={15} />Unduh format CSV</a>
        </section>
      )}
      {data?.total_files > 0 && (
        <>
          <Filters options={data.filter_options} loading={loading} onApply={(values) => { setNotice(''); setFilters(values); }} />
          {data.status === 'empty' ? <p role="status" className={panel + ' py-10 text-center text-xs text-stone-600'}>{data.message} Coba ubah pilihan atau tekan Reset.</p>
            : <Results data={data} />}
        </>
      )}
    </div>
  );
}
