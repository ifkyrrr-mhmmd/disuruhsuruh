import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, RotateCcw, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../../components/ui/Dialog';
import api from '../../lib/api';
import { Choice } from './Controls';
import Results, { number, panel, heading } from './BusinessResults';

const primary = 'min-h-11 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50';
const field = 'mt-1 block h-11 w-full min-w-0 rounded-lg border border-stone-200 bg-white px-2 text-base sm:text-sm font-medium text-charcoal-900';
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
          Pilih satu CSV atau XLSX, maksimal 5 MB dan 10.000 baris. Letakkan judul kolom pada baris pertama di lembar pertama. Untuk pesanan bersama, bagi nominal per petugas agar total kas tidak terhitung berulang.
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

function Filters({ options, selected, change, dateError }) {
  const { months, staff_names, service_types, areas, date_range } = options;
  return (
    <section className={panel} aria-label="Filter analisis bisnis">
      <div className="grid sm:grid-cols-2 gap-3 text-xs font-semibold text-stone-600 md:grid-cols-3 xl:grid-cols-6">
        {[['start_date', 'Dari tanggal'], ['end_date', 'Sampai tanggal']].map(([name, label]) => (
          <label key={name} className="min-w-0">{label}
            <input type="date" name={name} value={selected[name] || ''} onChange={event => change(name, event.target.value)} className={field} min={date_range.min_date} max={date_range.max_date} />
          </label>
        ))}
        {[['month', 'Bulan', months], ['service_type', 'Layanan', service_types], ['staff_name', 'Petugas', staff_names], ['area', 'Wilayah', areas]].map(([name, label, items]) => (
          <div key={name} className="min-w-0 grid gap-1">
            {label}
            <Choice label={label} value={selected[name]} options={{ all: 'Semua', ...Object.fromEntries(items.map(item => [item, item])) }}
              onChange={v => change(name, v)} />
          </div>
        ))}
      </div>
      {dateError && <p role="status" className="mt-2 text-xs text-stone-600">{dateError}</p>}
    </section>
  );
}

export default function BusinessAnalyticsPanel() {
  const [data, setData] = useState(null);
  const [{ filters, delay }, setQuery] = useState({ filters: {}, delay: 0 });
  const { start_date: start, end_date: end } = filters;
  const range = data?.filter_options.date_range;
  const active = Object.keys(filters).some(key => key !== 'page');
  let dateError = '';
  if (start || end) {
    if (!start || !end) dateError = 'Lengkapi kedua tanggal untuk memperbarui hasil.';
    else if (start > end) dateError = 'Tanggal akhir harus sama atau setelah tanggal awal.';
    else if (start < range?.min_date || end > range?.max_date) dateError = 'Pilih tanggal dalam rentang data yang tersedia.';
  }

  const change = (name, value) => {
    setNotice('');
    setQuery(prev => {
      const next = { ...prev.filters };
      delete next.page;
      if (value) next[name] = value;
      else delete next[name];
      return { filters: next, delay: 300 };
    });
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setError('');
    if (dateError) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/admin/analytics/business', {
          params: { ...filters, page_size: 10 }, portal: 'admin', signal,
        });
        if (!signal.aborted) setData(res.data.data);
      } catch (err) {
        if (!signal.aborted) setError(err.message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, delay, dateError]);

  const uploaded = (file) => {
    setNotice(file.filename + ' berhasil disimpan. ' + number(file.total_valid_rows) + ' baris dari ' + file.detected_periods.join(', ') + '.');
    setData(null);
    setQuery({ filters: {}, delay: 0 });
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
        <div className="flex items-center gap-2">
          {active && (
            <button type="button" aria-label="Reset filter" title="Reset filter"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50"
              onClick={() => setQuery({ filters: {}, delay: 0 })}>
              <RotateCcw size={16} />
            </button>
          )}
          {data && <DatasetUpload files={data.files} onSaved={uploaded} disabled={loading} />}
        </div>
      </section>
      {notice && <p role="status" className="flex items-center gap-2 break-all rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
        <CheckCircle2 size={16} className="shrink-0" />{notice}
      </p>}
      {error && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-xs text-rose-800">
        {error} {data && 'Hasil sebelumnya masih ditampilkan.'}
        <button className="ml-2 font-bold underline" onClick={() => setQuery({ filters: { ...filters }, delay: 0 })}>Coba lagi</button>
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
          <Filters options={data.filter_options} selected={filters} change={change} dateError={dateError} />
          {data.status === 'empty' ? <p role="status" className={panel + ' py-10 text-center text-xs text-stone-600'}>{data.message}</p>
            : <Results data={data} busy={loading || !!error || !!dateError} onPage={page => setQuery({ filters: { ...filters, page }, delay: 0 })} />}
        </>
      )}
    </div>
  );
}
