import React, { useCallback, useState } from 'react';
import { BarChart3, Clock, MapPin, RefreshCw, Star, Target } from 'lucide-react';
import { usePolling } from '../../hooks/usePolling';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';

function HorizontalBarList({ items, labelKey, emptyText }) {
  if (!items || items.length === 0) {
    return <p className="text-xs text-stone-400 py-4 text-center">{emptyText}</p>;
  }
  const maxCount = Math.max(1, ...items.map((i) => Number(i.count) || 0));

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const count = Number(item.count) || 0;
        const pct = Math.round((count / maxCount) * 100);
        const label = String(item[labelKey] || '-').replace(/_/g, ' ');
        return (
          <div key={label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-stone-700 capitalize">{label}</span>
              <span className="font-bold text-charcoal-900">{count} order</span>
            </div>
            <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-600 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function DsAnalyticsPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/analytics', { portal: 'admin' });
      if (res.data?.data?.total_orders == null) throw new Error('Data analitik belum tersedia.');
      setData(res.data.data);
      setError(null);
    } catch (err) {
      setError(err.message || 'Gagal memuat analitik operasional.');
    } finally {
      setLoading(false);
    }
  }, []);

  usePolling(loadAnalytics, 7000);

  if (loading && !data) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-stone-500">
        Memuat wawasan analitik DS Samarinda...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-6 text-xs text-red-700 text-center">
        <p>{error}</p>
        <button type="button" onClick={loadAnalytics} className="mt-2 font-bold underline">Coba lagi</button>
      </div>
    );
  }

  const accuracy = data?.pricing_accuracy || {
    adjusted_orders: 0,
    adjustment_rate_pct: 0,
    avg_abs_diff_idr: 0,
  };
  const hourly = data?.by_hour || [];
  const reviews = data?.reviews;
  const classified = reviews ? reviews.positive + reviews.negative : 0;
  const positivePct = classified ? Math.round(100 * reviews.positive / classified) : 0;
  const maxHour = Math.max(1, ...hourly.map((h) => Number(h.count) || 0));

  return (
    <div className="space-y-5">
      {error && <p role="status" className="text-xs text-amber-800">Pembaruan tertunda. Menampilkan data terakhir.</p>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-charcoal-900">
              Analitik Pesanan
            </h2>
            <p className="text-[11px] text-stone-500">
              Pola permintaan di Samarinda dan perubahan biaya jasa dari {data?.total_orders || 0} pesanan.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAnalytics}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-700"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Muat Ulang</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div className="flex items-center gap-2 text-stone-500 text-[11px] font-bold uppercase">
            <Target className="w-4 h-4 text-emerald-600" />
            <span>Tingkat Penyesuaian Lapangan</span>
          </div>
          <p className="text-2xl font-black text-charcoal-900 mt-1">{accuracy.adjustment_rate_pct}%</p>
          <span className="text-[11px] text-stone-500">
            {accuracy.adjusted_orders} dari {data?.total_orders || 0} pesanan mengalami penyesuaian harga
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div className="flex items-center gap-2 text-stone-500 text-[11px] font-bold uppercase">
            <BarChart3 className="w-4 h-4 text-brand-600" />
            <span>Rata-Rata Selisih Harga</span>
          </div>
          <p className="text-xl break-words sm:text-2xl font-black text-brand-600 mt-1">{formatRupiah(accuracy.avg_abs_diff_idr)}</p>
          <span className="text-[11px] text-stone-500">
            Rata-rata selisih absolut antara estimasi dan biaya jasa akhir, hanya untuk pesanan yang harganya berubah.
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div className="flex items-center gap-2 text-stone-500 text-[11px] font-bold uppercase">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span>Kecamatan Teraktif</span>
          </div>
          <p className="text-xl font-black text-charcoal-900 mt-1 break-words">
            {data?.by_district?.[0]?.district || '-'}
          </p>
          <span className="text-[11px] text-stone-500">
            {data?.by_district?.[0]?.count || 0} pesanan tercatat di wilayah ini
          </span>
        </div>
      </div>

      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-sm font-extrabold">
          <Star aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-500" />
          Penilaian pelanggan
        </h3>
        {reviews?.count ? (
          <>
            <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-stone-600">
              <strong className="text-2xl font-black text-charcoal-900">
                {reviews.average_rating.toLocaleString('id-ID', { minimumFractionDigits: 1 })}/5
              </strong>
              dari {reviews.count} penilaian
            </div>
            {classified > 0 && (
              <div className="space-y-2 text-xs text-stone-700">
                <p>{positivePct}% positif dari {classified} ulasan yang sudah dianalisis.</p>
                <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-rose-500">
                  <div className="bg-emerald-600" style={{ width: (100 * reviews.positive / classified) + '%' }} />
                </div>
              </div>
            )}
            <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {[
                ['Sentimen positif', reviews.positive, 'bg-emerald-50 text-emerald-900'],
                ['Sentimen negatif', reviews.negative, 'bg-rose-50 text-rose-900'],
                ['Menunggu hasil', reviews.pending, 'bg-amber-50 text-amber-900'],
                ['Hanya bintang', reviews.stars_only, 'bg-stone-100 text-stone-700'],
              ].map(([label, count, color]) => (
                <div key={label} className={`rounded-xl p-3 ${color}`}>
                  <dt>{label}</dt>
                  <dd className="mt-1 text-lg font-bold">{count}</dd>
                </div>
              ))}
            </dl>
            {(reviews.needs_manual_review > 0 || reviews.pending > 0) && (
              <p className="text-xs leading-relaxed text-stone-600">
                {reviews.needs_manual_review > 0 && <strong>{reviews.needs_manual_review} ulasan perlu diperiksa. </strong>}
                Buka Pesanan → Selesai → Rincian untuk membaca ulasan
                {reviews.pending > 0 && ' atau mencoba lagi analisis yang tertunda'}.
              </p>
            )}
          </>
        ) : <p className="text-xs text-stone-500">Belum ada penilaian pelanggan.</p>}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-brand-600" />
            <span>Sebaran Order per Kecamatan Samarinda</span>
          </h3>
          <HorizontalBarList
            items={data?.by_district}
            labelKey="district"
            emptyText="Belum ada data kecamatan tercatat."
          />
        </div>

        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-brand-600" />
            <span>Proporsi Layanan Terpopuler</span>
          </h3>
          <HorizontalBarList
            items={data?.by_service}
            labelKey="service_type"
            emptyText="Belum ada data layanan tercatat."
          />
        </div>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-brand-600" />
          <span>Jam Ramai Pesanan (WITA / Asia-Makassar)</span>
        </h3>
        {hourly.length === 0 ? (
          <p className="text-xs text-stone-400 py-4 text-center">Belum ada distribusi jam pesanan.</p>
        ) : (
          <div className="flex items-end gap-2 overflow-x-auto pt-4 pb-1 min-h-[120px]">
            {hourly.map((slot) => {
              const count = Number(slot.count) || 0;
              const heightPx = Math.max(12, Math.round((count / maxHour) * 80));
              return (
                <div key={slot.hour} className="flex flex-col items-center gap-1 min-w-[44px]">
                  <span className="text-[10px] font-bold text-charcoal-900">{count}</span>
                  <div
                    className="w-6 rounded-t-md bg-brand-600/90 transition-all"
                    style={{ height: `${heightPx}px` }}
                    title={`${slot.hour} WITA: ${count} pesanan`}
                  />
                  <span className="text-[10px] font-mono text-stone-500">{slot.hour}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
