import NumericInput from '../../components/ui/NumericInput';
import React, { useId, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  MessageCircle,
  Play,
  QrCode,
  SlidersHorizontal,
} from 'lucide-react';
import { createWaLink, formatRupiah } from '../../lib/utils';
import { isCleaningServiceType } from '../order/constants';

const STATUS_BADGE_STYLES = {
  MITRA_ASSIGNED: { label: 'Tugas Baru', cls: 'bg-blue-100 text-blue-800' },
  IN_PROGRESS: { label: 'Sedang Dikerjakan', cls: 'bg-purple-100 text-purple-800' },
  AWAITING_FINAL_PRICE: { label: 'Menunggu Admin', cls: 'bg-amber-100 text-amber-900' },
  AWAITING_PAYMENT: { label: 'Menunggu Pembayaran', cls: 'bg-orange-100 text-orange-800' },
  COMPLETED: { label: 'Selesai & Lunas', cls: 'bg-emerald-100 text-emerald-800' },
};

export default function MitraOrderCard({
  order,
  onStart,
  onCompleteMatch,
  onOpenAdjustment,
  onConfirmCod,
}) {
  const [reimbursementInput, setReimbursementInput] = useState(
    String(Number(order.items_reimbursement_amount) || '')
  );
  const reimbursementFormId = useId();

  const badge = STATUS_BADGE_STYLES[order.status] || {
    label: order.status,
    cls: 'bg-stone-100 text-stone-700',
  };

  const servicePrice = Number(order.final_price || order.initial_estimated_price) || 0;
  const reimbursement = Number(order.items_reimbursement_amount) || 0;
  const totalPayable = servicePrice + reimbursement;
  const isTitipBeli = order.service_type === 'titip_beli';
  const needsShoppingPoint = isTitipBeli && (order.pickup_lat == null || order.pickup_lng == null);
  const isCleaning = isCleaningServiceType(order.service_type);
  const needsCleaningReview = isCleaning && (order.requires_survey
    || (order.status === 'AWAITING_FINAL_PRICE' && order.mitra_predicted_price == null));

  const waLink = createWaLink(
    order.customer_phone,
    `Halo Kak ${order.customer_name}, saya mitra disuruhsuruh untuk pesanan [${order.nano_id}].`
  );

  return (
    <article className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-black text-sm text-brand-600">{order.nano_id}</span>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}>
              {badge.label}
            </span>
          </div>
          <p className="text-xs font-bold text-charcoal-900 capitalize mt-1">
            {order.service_type.replace(/_/g, ' ')} · {needsShoppingPoint ? 'Estimasi awal ' : ''}{order.distance_km} km
          </p>
        </div>

        <a
          href={waLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl shrink-0 transition"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Chat WA</span>
        </a>
      </div>

      <div className="bg-stone-50 rounded-xl p-3 border border-stone-200/80 space-y-2 text-xs">
        <div className="flex justify-between">
          <span className="text-stone-500">Pelanggan:</span>
          <span className="font-bold text-charcoal-900">
            {order.customer_name} ({order.customer_phone})
          </span>
        </div>
        {order.pickup_address && (
          <div>
            <span className="text-[10px] font-bold uppercase text-emerald-700 block">
              Titik A {order.pickup_district ? `(${order.pickup_district})` : ''}
            </span>
            <p className="text-stone-700 font-medium">{order.pickup_address}</p>
          </div>
        )}
        <div>
          <span className="text-[10px] font-bold uppercase text-brand-700 block">
            Titik B {order.dropoff_district ? `(${order.dropoff_district})` : ''}
          </span>
          <p className="text-stone-700 font-medium">{order.dropoff_address}</p>
        </div>
        {order.dynamic_payload?.shopping_list && (
          <div className="pt-1.5 border-t border-stone-200">
            <span className="text-[10px] font-bold uppercase text-stone-500 block">Daftar Belanja:</span>
            <p className="text-stone-800 whitespace-pre-line">{order.dynamic_payload.shopping_list}</p>
          </div>
        )}
        {order.custom_service_notes && (
          <div className="pt-1.5 border-t border-stone-200">
            <span className="text-[10px] font-bold uppercase text-stone-500 block">Catatan Khusus:</span>
            <p className="text-stone-800">{order.custom_service_notes}</p>
          </div>
        )}
        {isCleaning && order.dynamic_payload?.cleaning_notes && (
          <div className="border-t border-stone-200 pt-2">
            <span className="block font-bold text-stone-700">Catatan alat atau akses</span>
            <p className="whitespace-pre-line text-stone-800">{order.dynamic_payload.cleaning_notes}</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs bg-brand-50/50 border border-brand-200/70 rounded-xl px-3.5 py-2.5">
        <div>
          <span className="text-[10px] text-stone-500 font-bold uppercase block">
            {order.status === 'AWAITING_PAYMENT' || order.status === 'COMPLETED'
              ? 'Total Tagihan Final'
              : 'Estimasi Tarif Jasa'}
          </span>
          <span className="text-base font-black text-brand-600">
            {needsCleaningReview && !['AWAITING_PAYMENT', 'COMPLETED'].includes(order.status)
              ? 'Menunggu harga dari admin' : formatRupiah(totalPayable)}
          </span>
          {reimbursement > 0 && (
            <span className="block text-[10px] text-stone-600">
              Jasa {formatRupiah(servicePrice)} + Talangan {formatRupiah(reimbursement)}
            </span>
          )}
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 font-bold text-stone-700">
          {order.payment_method === 'QRIS_DIGITAL' ? 'QRIS' : 'Tunai (COD)'}
        </span>
      </div>

      {order.status === 'MITRA_ASSIGNED' && (
        <button
          type="button"
          onClick={() => onStart(order)}
          className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow transition active:scale-[0.98]"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Mulai Kerjakan Pesanan</span>
        </button>
      )}

      {order.status === 'IN_PROGRESS' && (
        <div className="space-y-3 pt-1">
          {isTitipBeli && !needsShoppingPoint && (
            <form id={reimbursementFormId} onSubmit={(event) => {
              event.preventDefault();
              onCompleteMatch(order, Number(reimbursementInput) || 0);
            }}>
              <label htmlFor={`${reimbursementFormId}-amount`} className="block text-[11px] font-bold text-stone-700 mb-1">
                Total Struk Talangan Belanja Asli (Rp, opsional jika 0):
              </label>
              <NumericInput
                id={`${reimbursementFormId}-amount`}
                min="0"
                max="20000000"
                placeholder="Contoh: 85000"
                value={reimbursementInput}
                onValueChange={setReimbursementInput}
                className="w-full text-sm font-bold bg-stone-50 border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {!needsShoppingPoint && !needsCleaningReview && <button
              type={isTitipBeli ? 'submit' : 'button'}
              form={isTitipBeli ? reimbursementFormId : undefined}
              onClick={isTitipBeli ? undefined : () => onCompleteMatch(order, 0)}
              className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow transition active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Kondisi Sesuai · Tagih</span>
            </button>}

            <button
              type="button"
              onClick={() => onOpenAdjustment(order)}
              className="py-3 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{needsCleaningReview ? 'Ajukan Hasil Survei' : needsShoppingPoint ? 'Tentukan Titik Toko Aktual' : 'Ajukan Penyesuaian'}</span>
            </button>
          </div>
        </div>
      )}

      {order.status === 'AWAITING_FINAL_PRICE' && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Pengajuan penyesuaian terkirim. Menunggu Admin menyetujui harga final.</span>
        </div>
      )}

      {order.status === 'AWAITING_PAYMENT' &&
        (order.payment_method === 'QRIS_DIGITAL' ? (
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center gap-2">
            <QrCode className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Menunggu pelanggan scan QRIS sebesar {formatRupiah(totalPayable)}. Status otomatis selesai saat lunas.</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onConfirmCod(order, totalPayable)}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow transition active:scale-[0.98]"
          >
            <Banknote className="w-4 h-4" />
            <span>Konfirmasi Terima Tunai ({formatRupiah(totalPayable)})</span>
          </button>
        ))}
    </article>
  );
}
