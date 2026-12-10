import React from 'react';
import { AlertCircle } from 'lucide-react';
import { formatRupiah } from '../../lib/utils';

const formatDetailPairs = (detail) => {
  if (!detail || typeof detail !== 'object') return [];
  const skip = new Set(['id', 'order_id', 'phase', 'service_type', 'created_at']);
  const labels = {
    vehicle_type: 'Armada',
    additional_stops: 'Titik Singgah',
    urgency_level: 'Urgensi',
    item_condition: 'Kondisi Muatan',
    shopping_location: 'Lokasi Belanja',
    shopping_address: 'Alamat Toko Aktual',
    route_distance_km: detail.route_is_estimate ? 'Perkiraan Jarak Belanja' : 'Jarak Rute Belanja',
    item_count: 'Jumlah Item',
    store_count: 'Jumlah Toko',
    difficulty_item: 'Kompleksitas',
    dirt_level: 'Tingkat Kotoran',
    worker_count: 'Jumlah Petugas',
    duration_hours: 'Durasi (Jam)',
    property_type: 'Properti',
    tank_count: 'Jumlah Tandon',
    tank_capacity_label: 'Kapasitas',
    tank_position: 'Posisi Tandon',
  };

  return Object.entries(detail)
    .filter(([k, v]) => !skip.has(k) && labels[k] && v !== null && v !== undefined && v !== '')
    .map(([k, v]) => ({ label: labels[k], value: k === 'route_distance_km' ? `${Number(v)} km` : String(v) }));
};

export default function TrackingPricingCard({ order }) {
  const pricing = order.pricing || {
    initial_estimated_price: order.initial_estimated_price || 0,
    final_price: order.final_price || 0,
    items_reimbursement_amount: order.items_reimbursement_amount || 0,
    total_payable: (Number(order.final_price) || 0) + (Number(order.items_reimbursement_amount) || 0),
    has_price_change: Number(order.final_price) !== Number(order.initial_estimated_price),
    mitra_adjustment_notes: order.mitra_adjustment_notes || null,
    price_override_reason: order.price_override_reason || null,
  };

  const payment = order.payment || {
    method: order.payment_method,
    status: order.payment_status,
  };

  const initialPairs = formatDetailPairs(order.details?.initial);
  const actualPairs = formatDetailPairs(order.details?.actual);

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4 text-xs">
      <h3 className="font-bold text-stone-400 uppercase tracking-wider text-[11px]">
        Rincian Lokasi & Tagihan
      </h3>

      <div className="space-y-2">
        {order.pickup_address && (
          <div className="flex items-start gap-2">
            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
              A
            </span>
            <div>
              <span className="text-stone-400 block text-[10px]">
                Titik Asal {order.pickup_district ? `(${order.pickup_district})` : ''}:
              </span>
              <span className="font-semibold text-stone-800">{order.pickup_address}</span>
            </div>
          </div>
        )}

        <div className="flex items-start gap-2">
          <span className="w-4 h-4 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
            B
          </span>
          <div>
            <span className="text-stone-400 block text-[10px]">
              Titik Tujuan {order.dropoff_district ? `(${order.dropoff_district})` : ''}:
            </span>
            <span className="font-semibold text-stone-800">{order.dropoff_address}</span>
          </div>
        </div>
      </div>

      {actualPairs.length > 0 && (
        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
          <div className="flex items-center gap-1.5 text-amber-900 font-bold text-[11px]">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>Perbandingan Kondisi Awal vs Aktual Lapangan</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="bg-white rounded-lg p-2.5 border border-stone-200 space-y-1">
              <span className="font-bold text-stone-500 uppercase text-[10px] block">Pengajuan Awal</span>
              {initialPairs.map((pair) => (
                <p key={pair.label} className="text-stone-700">
                  <span className="text-stone-400">{pair.label}:</span> {pair.value}
                </p>
              ))}
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-amber-300 space-y-1">
              <span className="font-bold text-amber-800 uppercase text-[10px] block">Aktual Lapangan</span>
              {actualPairs.map((pair) => (
                <p key={pair.label} className="text-stone-800 font-medium">
                  <span className="text-stone-400 font-normal">{pair.label}:</span> {pair.value}
                </p>
              ))}
            </div>
          </div>
          {pricing.mitra_adjustment_notes && (
            <p className="text-[11px] text-amber-900">
              <strong>Catatan Mitra:</strong> {pricing.mitra_adjustment_notes}
            </p>
          )}
          {pricing.price_override_reason && (
            <p className="text-[11px] text-amber-900">
              <strong>Keputusan Admin:</strong> {pricing.price_override_reason}
            </p>
          )}
        </div>
      )}

      <div className="pt-3 border-t border-stone-100 space-y-2 text-stone-600">
        <div className="flex justify-between">
          <span>Estimasi Awal Jasa:</span>
          <span className="font-semibold text-stone-800">
            {pricing.initial_estimated_price == null ? 'Ditentukan setelah survei' : formatRupiah(pricing.initial_estimated_price)}
          </span>
        </div>

        {!pricing.survey_pending && pricing.final_price !== pricing.initial_estimated_price && (
          <div className="flex justify-between text-brand-700">
            <span>Tarif Jasa Final (Disetujui Admin):</span>
            <span className="font-bold">{formatRupiah(pricing.final_price)}</span>
          </div>
        )}

        {Number(pricing.items_reimbursement_amount) > 0 && (
          <div className="flex justify-between text-stone-700">
            <span>Reimbursement Struk Belanja:</span>
            <span className="font-bold">{formatRupiah(pricing.items_reimbursement_amount)}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span>Metode Pembayaran:</span>
          <span className="font-bold text-charcoal-900">
            {payment.method === 'QRIS_DIGITAL' ? 'QRIS Digital' : 'Tunai (COD)'}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span>Status Pembayaran:</span>
          <span
            className={`font-bold px-2 py-0.5 rounded text-[11px] ${
              payment.status === 'PAID'
                ? 'bg-emerald-100 text-emerald-800'
                : payment.status === 'REFUNDED'
                ? 'bg-purple-100 text-purple-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {pricing.survey_pending ? 'Menunggu konfirmasi admin' : payment.status}
          </span>
        </div>
      </div>

      <div className="flex justify-between items-baseline pt-3 border-t border-stone-200">
        <span className="font-bold text-stone-800">Total Tagihan Dibayar:</span>
        <span className="text-lg font-black text-brand-600">
          {pricing.survey_pending ? 'Tagihan belum diterbitkan' : formatRupiah(pricing.total_payable)}
        </span>
      </div>
    </div>
  );
}
