import React from 'react';
import { AlertTriangle, Clock, Info, ShieldCheck } from 'lucide-react';
import { useOrder } from './OrderContext';
import { isCleaningServiceType, TITIP_BELI_INITIAL_DISTANCE_KM } from './constants';
import { formatRupiah } from '../../lib/utils';

const getBreakdownRows = ({ serviceType, locations, breakdown }) => {
  if (!breakdown || typeof breakdown !== 'object') return [];
  const rows = [];

  if (Number(breakdown.base_tariff) > 0) {
    rows.push({
      label: 'Tarif Dasar (0-3 km pertama)',
      amount: Number(breakdown.base_tariff),
    });
  }
  if (Number(breakdown.distance_fee) > 0) {
    rows.push({
      label: `Biaya Jarak (${locations.distanceKm} km)`,
      amount: Number(breakdown.distance_fee),
    });
  }
  if (Number(breakdown.additional_stops_fee) > 0) {
    rows.push({
      label: 'Biaya Mampir Tambahan',
      amount: Number(breakdown.additional_stops_fee),
    });
  }
  if (Number(breakdown.cleaning_fee) > 0) {
    const workers = breakdown.worker_count || 1;
    const hours = breakdown.duration_hours || 2;
    rows.push({
      label: `Biaya Jasa Kebersihan (${workers} orang x ${hours} jam)`,
      amount: Number(breakdown.cleaning_fee),
    });
  }
  if (Number(breakdown.tank_base_fee) > 0) {
    const count = breakdown.tank_count || 1;
    const cap = breakdown.tank_capacity_label || '';
    rows.push({
      label: `Biaya Kuras Tandon (${count} unit, ${cap})`,
      amount: Number(breakdown.tank_base_fee),
    });
  }
  if (Number(breakdown.condition_fee) > 0) {
    rows.push({
      label: 'Tambahan minimum untuk tandon kotor berat',
      amount: Number(breakdown.condition_fee),
    });
  }
  if (Number(breakdown.transport_fee) > 0) {
    rows.push({
      label: `Transport (${breakdown.transport_worker_count} petugas × ${formatRupiah(breakdown.transport_rate_per_worker)})`,
      amount: Number(breakdown.transport_fee),
    });
  }

  return rows;
};

const getExtraFeeDescription = (serviceType, details) => {
  if (serviceType === 'titip_beli') {
    return { label: 'Biaya Jasa Belanja', hint: 'Sesuai jumlah item, toko, dan tingkat kesulitan' };
  }
  const factors = [];
  if (details.urgency_level === 'urgent') factors.push('Prioritas');
  if (details.vehicle_type !== 'mobil' && details.item_condition === 'heavy') {
    factors.push('Barang Besar / Berat');
  }
  return {
    label: 'Biaya Tambahan Kondisi',
    hint: factors.length > 0 ? factors.join(', ') : 'Menyesuaikan rute & jam layanan',
  };
};

export default function PriceBreakdownCard() {
  const { serviceType, locations, sanitizedDetails, pricing } = useOrder();
  const isCleaning = isCleaningServiceType(serviceType);
  const isTitipBeli = serviceType === 'titip_beli';
  const hasShoppingPoint = Boolean(locations.pickupCoords);

  const breakdownRows = getBreakdownRows({
    serviceType,
    locations,
    breakdown: pricing.layer1_breakdown,
  });

  const extraDelta = Number(pricing.layer2_delta_rp) || 0;
  const extraInfo = getExtraFeeDescription(serviceType, sanitizedDetails);

  return (
    <div className="bg-white rounded-2xl border-2 border-brand-100 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100 flex-wrap">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <span className="text-xs font-bold text-charcoal-900 uppercase tracking-wider">
            Rincian Estimasi Biaya
          </span>
        </div>
      </div>

      <div className="space-y-2.5 text-xs text-stone-600">
        {!isTitipBeli && breakdownRows.length > 0 ? (
          breakdownRows.map((row) => (
            <div key={row.label} className="flex justify-between items-center gap-2">
              <span>{row.label}</span>
              <span className="font-semibold text-stone-800 shrink-0">{formatRupiah(row.amount)}</span>
            </div>
          ))
        ) : !pricing.error && !pricing.requires_survey && (
          <div className="flex justify-between items-center">
            <span>{isTitipBeli ? 'Ongkir awal' : 'Tarif Dasar'}</span>
            <span className="font-semibold text-stone-800">
              {pricing.layer1_base_price == null ? 'Menghitung...' : formatRupiah(pricing.layer1_base_price)}
            </span>
          </div>
        )}

        {pricing.helper_fee > 0 && (
          <div className="flex justify-between gap-2">
            <span>Helper · 1 orang × 1 jam</span>
            <strong>{formatRupiah(pricing.helper_fee)}</strong>
          </div>
        )}
        {extraDelta > 0 && (
          <div className="flex justify-between items-start gap-2 pt-2 border-t border-dashed border-stone-200">
            <div>
              <span className="font-semibold text-stone-800 block">{extraInfo.label}</span>
              <span className="text-[11px] text-stone-400">{extraInfo.hint}</span>
            </div>
            <span className="font-bold text-brand-700 shrink-0">+{formatRupiah(extraDelta)}</span>
          </div>
        )}
      </div>

      <div className="p-2.5 bg-stone-50 rounded-xl flex flex-wrap gap-1 items-center justify-between text-xs text-stone-600 border border-stone-100">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-stone-400" />
          <span>{isTitipBeli && !hasShoppingPoint ? 'Asumsi jarak awal' : isCleaning ? 'Jarak dari Basecamp:' : 'Jarak & Estimasi Tempuh:'}</span>
        </div>
        <span className="font-bold text-charcoal-900">
          {isTitipBeli && !hasShoppingPoint
            ? `${TITIP_BELI_INITIAL_DISTANCE_KM} km`
            : `${locations.distanceKm} km (${locations.durationMinutes || 20} menit)`}
        </span>
      </div>

      {pricing.requires_survey && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Admin akan memastikan kondisi lokasi dan biaya sebelum menerbitkan tagihan.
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

      <div className="pt-3 border-t border-stone-200 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="text-xs font-bold text-stone-500 uppercase block">
            {isTitipBeli ? 'Total Estimasi Jasa' : 'Estimasi Total Biaya:'}
          </span>
          <span className="text-[11px] text-stone-400">
            {isTitipBeli ? 'Harga barang dibayar sesuai struk' : 'Dibayar setelah layanan selesai dikerjakan'}
          </span>
        </div>
        <span className="min-w-0 text-right text-lg font-black text-brand-600 sm:text-2xl" aria-live="polite">
          {pricing.loading
            ? 'Menghitung...'
            : pricing.requires_survey
            ? 'Menunggu konfirmasi Admin'
            : pricing.error || pricing.recommended_price == null
            ? 'Belum tersedia'
            : pricing.maximum_price
            ? `${formatRupiah(pricing.recommended_price)} – ${formatRupiah(pricing.maximum_price)}`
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
