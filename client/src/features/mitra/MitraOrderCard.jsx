import NumericInput from '../../components/ui/NumericInput';
import React, { useId, useState } from 'react';
import {
  Banknote,
  ChevronDown,
  Package,
  Droplets,
  ShoppingBag,
  Sparkles,
  MapPin,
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
  CANCELLED_BY_ADMIN: { label: 'Dibatalkan Admin', cls: 'bg-stone-100 text-stone-700' },
  REFUND_REQUESTED: { label: 'Pengembalian Dana Diajukan', cls: 'bg-amber-100 text-amber-900' },
  REFUNDED: { label: 'Dana Dikembalikan', cls: 'bg-stone-100 text-stone-700' },
  COMPLETED: { label: 'Selesai & Lunas', cls: 'bg-emerald-100 text-emerald-800' },
};

export default function MitraOrderCard({
  order,
  hidden,
  onStart,
  onCompleteMatch,
  onOpenAdjustment,
  onConfirmCod,
}) {
  const [reimbursementInput, setReimbursementInput] = useState(
    String(Number(order.items_reimbursement_amount) || ''),
  );
  const reimbursementFormId = useId();

  const badge = STATUS_BADGE_STYLES[order.status] || {
    label: order.status,
    cls: 'bg-stone-100 text-stone-700',
  };

  const isFinalPrice = ['AWAITING_PAYMENT', 'COMPLETED'].includes(order.status);

  const isAwaitingApproval = order.status === 'AWAITING_FINAL_PRICE';
  const currentServicePrice = Number(order.final_price ?? order.initial_estimated_price);
  const servicePrice = isAwaitingApproval
    ? order.mitra_predicted_price == null
      ? null
      : Number(order.mitra_predicted_price)
    : currentServicePrice;
  const servicePriceLabel = isFinalPrice
    ? 'Jasa final'
    : isAwaitingApproval
      ? 'Ajuan jasa'
      : currentServicePrice !== Number(order.initial_estimated_price)
        ? 'Jasa dari admin'
        : 'Estimasi jasa';
  const reimbursement = Number(order.items_reimbursement_amount) || 0;
  const totalPayable = currentServicePrice + reimbursement;
  const isTitipBeli = order.service_type === 'titip_beli';
  const needsShoppingPoint = isTitipBeli && (order.pickup_lat == null || order.pickup_lng == null);
  const receiptAmount =
    order.status === 'IN_PROGRESS' && !needsShoppingPoint
      ? reimbursementInput
      : isFinalPrice || reimbursement > 0
        ? reimbursement
        : '';
  const details = order.dynamic_payload || {};
  const isCleaning = isCleaningServiceType(order.service_type);
  const needsCleaningReview =
    isCleaning && (order.requires_survey || (isAwaitingApproval && order.mitra_predicted_price == null));

  const waLink = createWaLink(
    order.customer_phone,
    `Halo Kak ${order.customer_name}, saya mitra disuruhsuruh untuk pesanan [${order.nano_id}].`,
  );

  const [expanded, setExpanded] = useState(false);
  const archived = [
    'COMPLETED',
    'CANCELLED_BY_ADMIN',
    'CANCELLED_BY_USER',
    'REFUND_REQUESTED',
    'REFUNDED',
  ].includes(order.status);
  const [title, Icon] = {
    antar_barang: ['Antar barang', Package],
    titip_beli: ['Titip beli', ShoppingBag],
    cleaning_rumah: ['Bersih rumah & kos', Sparkles],
    bersih_rumah: ['Bersih rumah & kos', Sparkles],
    cleaning_tandon: ['Bersih tandon', Droplets],
  }[order.service_type] || ['Layanan lainnya', Package];
  const date = new Date(order.created_at).toLocaleString('id-ID', {
    timeZone: 'Asia/Makassar',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <article
      hidden={hidden}
      className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 [overflow-wrap:anywhere] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-700">
            <Icon size={20} />
          </span>
          <div>
            <h2 className="font-bold tracking-tight">{title}</h2>
            <p className="text-xs text-stone-500">{date} WITA</p>
          </div>
        </div>
        <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + badge.cls}>{badge.label}</span>
      </div>
      {archived && (
        <button
          className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 border-t pt-3 text-left text-sm"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <span>{order.customer_name}</span>
          <span className="flex items-center gap-2 font-semibold">
            {order.status === 'COMPLETED' ? formatRupiah(totalPayable) : 'Rincian'}
            <ChevronDown size={16} className={expanded ? 'rotate-180' : ''} />
          </span>
        </button>
      )}
      {(!archived || expanded) && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-stone-600">
            <span className="font-mono">{order.nano_id}</span>
            <span>
              {needsShoppingPoint ? 'Estimasi awal ' : ''}
              {Number(order.distance_km).toLocaleString('id-ID')} km
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="block text-sm">{order.customer_name}</strong>
              <span className="text-xs text-stone-500">{order.customer_phone}</span>
            </div>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <MessageCircle size={16} /> WhatsApp
            </a>
          </div>
          <div className="space-y-3 text-sm">
            {!isCleaning && order.pickup_address && (
              <div className="flex items-start gap-3">
                <span className="mt-1.5 ml-1 size-3 shrink-0 rounded-full border-[3px] border-emerald-600" />
                <div>
                  <span className="text-xs text-stone-500">
                    {isTitipBeli ? 'Toko' : 'Jemput'} {order.pickup_district}
                  </span>
                  <p className="font-semibold">{order.pickup_address}</p>
                </div>
              </div>
            )}
            <div className="flex items-start gap-2">
              <MapPin size={20} className="mt-1 shrink-0 text-orange-700" />
              <div>
                <span className="text-xs text-stone-500">
                  {isCleaning ? 'Lokasi kerja' : 'Tujuan'} {order.dropoff_district}
                </span>
                <p className="font-semibold">{order.dropoff_address}</p>
              </div>
            </div>
            {isCleaning && details.duration_hours > 0 && (
              <p>
                {details.worker_count} petugas · {details.duration_hours} jam · {details.dirt_level}
              </p>
            )}
            {isCleaning && details.tank_capacity_label && (
              <p>
                {details.tank_count} tandon · {details.tank_capacity_label} ·{' '}
                {details.dirt_level?.replace(/_/g, ' ')}
              </p>
            )}
            {details.shopping_list && (
              <div className="pt-1.5 border-t border-stone-200">
                <span className="text-[10px] font-bold uppercase text-stone-500 block">Daftar Belanja:</span>
                <p className="text-stone-800 whitespace-pre-line max-h-32 overflow-y-auto">
                  {details.shopping_list}
                </p>
              </div>
            )}
            {order.custom_service_notes && (
              <div className="pt-1.5 border-t border-stone-200">
                <span className="text-[10px] font-bold uppercase text-stone-500 block">Catatan Khusus:</span>
                <p className="text-stone-800">{order.custom_service_notes}</p>
              </div>
            )}
            {isCleaning && details.cleaning_notes && (
              <div className="border-t border-stone-200 pt-2">
                <span className="block font-bold text-stone-700">Catatan alat atau akses</span>
                <p className="whitespace-pre-line text-stone-800">{details.cleaning_notes}</p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 text-sm bg-slate-50 rounded-xl px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-4">
            <dl className="min-w-0 flex-1 space-y-2 text-stone-700 tabular-nums">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <dt>{servicePriceLabel}</dt>
                <dd className="font-semibold">
                  {(needsCleaningReview && !isFinalPrice) || servicePrice == null
                    ? 'Menunggu Admin'
                    : formatRupiah(servicePrice)}
                </dd>
              </div>
              {isTitipBeli && (
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <dt>Biaya belanja</dt>
                  <dd className="font-semibold">
                    {receiptAmount === '' ? 'Belum diinput' : formatRupiah(receiptAmount)}
                  </dd>
                </div>
              )}
              {isFinalPrice && isTitipBeli && (
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-brand-200 pt-2 font-bold">
                  <dt>Total tagihan</dt>
                  <dd className="text-base font-black text-brand-700">{formatRupiah(totalPayable)}</dd>
                </div>
              )}
            </dl>
            <span className="self-start shrink-0 px-2.5 py-1 rounded-lg bg-white border border-stone-200 font-bold text-stone-700 sm:self-center">
              {order.payment_method === 'QRIS_DIGITAL' ? 'QRIS' : 'Tunai (COD)'}
            </span>
          </div>

          {order.is_member && <p className="text-sm font-semibold">Penanggung jawab · {order.mitra_user_name}</p>}
          {!!order.member_names?.length && <p className="text-xs text-stone-600">Anggota tim · {order.member_names.join(', ')}</p>}
          {!order.is_member && order.status === 'MITRA_ASSIGNED' && (
            <button
              type="button"
              onClick={() => onStart(order)}
              className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Mulai tugas</span>
            </button>
          )}

          {!order.is_member && order.status === 'IN_PROGRESS' && (
            <div className="space-y-3 pt-1">
              {isTitipBeli && !needsShoppingPoint && (
                <form
                  id={reimbursementFormId}
                  onSubmit={(event) => {
                    event.preventDefault();
                    onCompleteMatch(order, Number(reimbursementInput) || 0);
                  }}
                >
                  <label
                    htmlFor={`${reimbursementFormId}-amount`}
                    className="block text-[11px] font-bold text-stone-700 mb-1"
                  >
                    Biaya belanja sesuai struk (Rp). Kosongkan jika tidak ada.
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

              <div className="flex flex-wrap gap-2 [&>button]:min-h-11 [&>button]:flex-auto">
                {!needsShoppingPoint && !needsCleaningReview && (
                  <button
                    type={isTitipBeli ? 'submit' : 'button'}
                    form={isTitipBeli ? reimbursementFormId : undefined}
                    onClick={isTitipBeli ? undefined : () => onCompleteMatch(order, 0)}
                    className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{details.needs_helper ? 'Kirim ke admin' : 'Terbitkan tagihan'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onOpenAdjustment(
                      isTitipBeli
                        ? { ...order, items_reimbursement_amount: Number(reimbursementInput) || 0 }
                        : order,
                    )
                  }
                  className="py-3 px-4 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>
                    {needsCleaningReview
                      ? 'Ajukan Hasil Survei'
                      : needsShoppingPoint
                        ? 'Pilih lokasi toko'
                        : 'Sesuaikan harga'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {!order.is_member && order.status === 'AWAITING_FINAL_PRICE' && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Pengajuan penyesuaian terkirim. Menunggu Admin menyetujui harga final.</span>
            </div>
          )}

          {!order.is_member && order.status === 'AWAITING_PAYMENT' &&
            (order.payment_method === 'QRIS_DIGITAL' ? (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  Menunggu pelanggan scan QRIS sebesar {formatRupiah(totalPayable)}. Status otomatis selesai
                  saat lunas.
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onConfirmCod(order, totalPayable)}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
              >
                <Banknote className="w-4 h-4" />
                <span>Konfirmasi Terima Tunai ({formatRupiah(totalPayable)})</span>
              </button>
            ))}
        </>
      )}
    </article>
  );
}
