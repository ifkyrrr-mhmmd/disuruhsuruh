import React from 'react';
import { AlertTriangle, Clock, Info, ShieldCheck, Sparkles } from 'lucide-react';
import { useOrder } from './OrderContext';
import { isCleaningServiceType } from './constants';
import { formatRupiah } from '../../lib/utils';

const BREAKDOWN_LABELS = {
  base_tariff: 'Tarif Dasar SOP',
  distance_fee: 'Tambahan Jarak',
  additional_stops_fee: 'Titik Singgah Tambahan',
  cleaning_fee: 'Biaya Pengerjaan Cleaning',
  tank_base_fee: 'Tarif Kapasitas Tandon',
  condition_fee: 'Tambahan Kondisi Kotoran',
  transport_fee: 'Biaya Transport dari Basecamp',
};

export default function PriceBreakdownCard() {
  const { serviceType, locations, pricing } = useOrder();
  const isCleaning = isCleaningServiceType(serviceType);

  const breakdownRows = Object.entries(pricing.layer1_breakdown || {})
    .filter(([key, val]) => BREAKDOWN_LABELS[key] && Number(val) > 0)
    .map(([key, val]) => ({ label: BREAKDOWN_LABELS[key], amount: Number(val) }));

  const isMlService = !isCleaning;
  const layer2Delta = Number(pricing.layer2_delta_rp) || 0;
  const statusBadge = pricing.loading
    ? { label: 'Menghitung AI...', cls: 'text-amber-700 bg-amber-50' }
    : pricing.is_fallback
    ? { label: 'Fallback SOP', cls: 'text-amber-800 bg-amber-50' }
    : isMlService
    ? { label: 'Model AI Live (2-Layer)', cls: 'text-emerald-700 bg-emerald-50' }
    : { label: 'Tarif Resmi SOP', cls: 'text-blue-700 bg-blue-50' };

  return (
    <div className="bg-white rounded-2xl border-2 border-brand-100 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100 flex-wrap">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <span className="text-xs font-bold text-charcoal-900 uppercase tracking-wider">
            Transparansi Estimasi Tarif
          </span>
        </div>
        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${statusBadge.cls}`}>
          {statusBadge.label}
        </span>
      </div>

      <div className="space-y-2 text-xs text-stone-600">
        {breakdownRows.length > 0 ? (
          breakdownRows.map((row) => (
            <div key={row.label} className="flex justify-between items-center">
              <span>{row.label}</span>
              <span className="font-semibold text-stone-800">{formatRupiah(row.amount)}</span>
            </div>
          ))
        ) : (
          <div className="flex justify-between items-center">
            <span>Tarif Dasar Layanan (Layer 1 SOP)</span>
            <span className="font-semibold text-stone-800">
              {pricing.loading ? 'Menghitung...' : formatRupiah(pricing.layer1_base_price || 0)}
            </span>
          </div>
        )}

        {isMlService && (
          <div className="flex justify-between items-center pt-1.5 border-t border-dashed border-stone-200 text-brand-700">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Penyesuaian Dinamis AI (Layer 2)</span>
            </span>
            <span className="font-bold">
              {layer2Delta > 0 ? `+${formatRupiah(layer2Delta)}` : 'Rp0 (Kondisi Reguler)'}
            </span>
          </div>
        )}
      </div>

      <div className="p-2.5 bg-stone-50 rounded-xl flex items-center justify-between text-xs text-stone-600 border border-stone-100">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-stone-400" />
          <span>{isCleaning ? 'Jarak dari Basecamp:' : 'Estimasi Rute & Waktu:'}</span>
        </div>
        <span className="font-bold text-charcoal-900">
          {locations.distanceKm} km ({locations.durationMinutes || 20} mnt)
        </span>
      </div>

      {pricing.requires_survey && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Kondisi atau jarak ini memerlukan konfirmasi survei oleh Admin agar tarif final tetap adil.
          </span>
        </div>
      )}

      {Array.isArray(pricing.warnings) && pricing.warnings.length > 0 && (
        <div className="space-y-1">
          {pricing.warnings.map((warn, idx) => (
            <p key={idx} className="text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200/80 rounded-lg px-3 py-1.5">
              {warn}
            </p>
          ))}
        </div>
      )}

      {pricing.error && !pricing.loading && (
        <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
          {pricing.error}
        </p>
      )}

      <div className="pt-3 border-t border-stone-200 flex items-baseline justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-stone-500 uppercase block">
            Estimasi Awal Tagihan:
          </span>
          <span className="text-[11px] text-stone-400">
            Dibayar setelah layanan selesai dikerjakan mitra
          </span>
        </div>
        <span className="text-2xl font-black text-brand-600 shrink-0" aria-live="polite">
          {pricing.loading
            ? 'Menghitung...'
            : pricing.error
            ? 'Belum tersedia'
            : formatRupiah(pricing.recommended_price)}
        </span>
      </div>

      <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-start gap-2 text-[11px] text-stone-600 leading-relaxed">
        <Info className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
        <span>
          {pricing.disclaimer ||
            'Tarif ini adalah estimasi awal dan dapat berubah sewaktu-waktu menyesuaikan kondisi aktual di lapangan atas persetujuan Admin.'}
        </span>
      </div>
    </div>
  );
}
