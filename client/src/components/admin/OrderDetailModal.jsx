import React, { useState } from 'react';
import { formatRupiah, createWaLink } from '../../lib/utils';
import { X, Copy, Check, MessageCircle } from 'lucide-react';
import { useAdminOrderDetail } from '../../hooks/useAdminOrderDetail';
import OrderReviewDetail from '../../features/admin/OrderReviewDetail';
import FinalizeOrderDetails from '../../features/admin/FinalizeOrderDetails';
import { isCleaningServiceType, PAYMENT_STATUS_LABELS } from '../../features/order/constants';

export default function OrderDetailModal({ order: summary, onClose }) {
  const { detail, error, retry } = useAdminOrderDetail(summary?.id, summary?.review);
  const order = detail || summary;
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const isFinal = ['AWAITING_PAYMENT', 'COMPLETED'].includes(order.status);
  const isCleaning = isCleaningServiceType(order.service_type);
  const waitingForSurvey = isCleaning && !isFinal && order.requires_survey;
  const reimbursement = Number(order.items_reimbursement_amount) || 0;

  const handleCopyTrackLink = () => {
    const fullUrl = `${window.location.origin}/track/${order.nano_id}`;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const customerWaLink = createWaLink(
    order.customer_phone,
    `Halo ${order.customer_name}, kami dari tim admin disuruhsuruh Samarinda terkait pesanan [${order.nano_id}].`
  );

  return (
    <div className="fixed inset-0 z-50 bg-charcoal-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90dvh] overflow-y-auto [overflow-wrap:anywhere] animate-scaleUp">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-charcoal-900">
              Rincian Lengkap Pesanan
            </h3>
            <span className="text-xs font-mono font-bold text-brand-600">
              {order.nano_id}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup rincian pesanan"
            className="p-1.5 text-slate-400 hover:text-charcoal-900 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Basic Info */}
        <div className="grid sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <span className="text-slate-400 block text-[10px] uppercase font-bold">Layanan</span>
            <span className="font-bold text-slate-800 capitalize">{order.service_type.replace('_', ' ')}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px] uppercase font-bold">Waktu Pesan</span>
            <span className="font-medium text-slate-800">{new Date(order.created_at).toLocaleString('id-ID')}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px] uppercase font-bold">Pelanggan</span>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="font-bold text-slate-800">{order.customer_name} ({order.customer_phone})</span>
              <a
                href={customerWaLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2 py-0.5 rounded-lg transition"
                title="Chat WA Pelanggan"
              >
                <MessageCircle className="w-3 h-3 fill-current" />
                <span>Chat WA</span>
              </a>
            </div>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px] uppercase font-bold">Metode / Status Bayar</span>
            <span className="font-bold text-slate-800">{order.payment_method === 'QRIS_DIGITAL' ? 'QRIS' : 'Tunai (COD)'} ({PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status})</span>
          </div>
        </div>

        {/* Addresses */}
        <div className="space-y-2 text-xs">
          {!isCleaning && order.pickup_address && (
            <div className="flex items-start gap-2">
              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                A
              </span>
              <div>
                <span className="text-slate-400 block text-[10px]">Titik Jemput:</span>
                <span className="text-slate-800 font-medium">{order.pickup_address}</span>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2">
            <span className="w-4 h-4 rounded-full bg-brand-100 text-brand-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
              B
            </span>
            <div>
              <span className="text-slate-400 block text-[10px]">{isCleaning ? 'Lokasi pengerjaan' : 'Alamat tujuan'}</span>
              <span className="text-slate-800 font-medium">{order.dropoff_address}</span>
            </div>
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
            <p>{error}</p>
            <button type="button" className="mt-2 font-bold underline" onClick={retry}>Coba lagi</button>
          </div>
        ) : !detail ? (
          <p role="status" className="text-sm text-stone-600">Memuat rincian pesanan.</p>
        ) : (
          <>
            {order.status === 'COMPLETED' && (
              <OrderReviewDetail key={order.id} orderId={order.id} review={order.review} onAnalyzed={retry} />
            )}
            <div className={order.details.actual ? 'grid gap-3 sm:grid-cols-2' : ''}>
              <FinalizeOrderDetails detail={order.details.initial || order.dynamic_payload} />
              {order.details.actual && <FinalizeOrderDetails detail={order.details.actual} actual />}
            </div>
            {order.custom_service_notes && <p className="text-sm">{order.custom_service_notes}</p>}
            {order.mitra_adjustment_notes && <p className="text-sm">Catatan Mitra · {order.mitra_adjustment_notes}</p>}

            <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/60 p-3.5 text-xs">
              {(order.status === 'AWAITING_FINAL_PRICE' || Number(order.final_price) !== Number(order.initial_estimated_price)) && (
                <p>Estimasi awal jasa · {isCleaning && !Number(order.initial_estimated_price)
                  ? 'Perlu survei' : formatRupiah(order.initial_estimated_price)}</p>
              )}
              {waitingForSurvey ? (
                <p>Menunggu konfirmasi Admin</p>
              ) : order.status === 'AWAITING_FINAL_PRICE' ? (
                <p>Pengajuan biaya jasa · {formatRupiah(order.mitra_predicted_price)}</p>
              ) : (
                <p>{isFinal ? 'Biaya jasa final' : 'Biaya jasa saat ini'} · {formatRupiah(order.final_price)}</p>
              )}
              {order.service_type === 'titip_beli' && (
                <p>Biaya belanja sesuai struk · {isFinal || reimbursement > 0 ? formatRupiah(reimbursement) : 'Belum diinput'}</p>
              )}
              {isFinal && <p className="border-t border-brand-200 pt-2 text-sm font-bold">Total tagihan · {formatRupiah(order.total_payable)}</p>}
              {order.price_override_reason && <p>Alasan perubahan harga · {order.price_override_reason}</p>}
            </div>
          </>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2 pt-2">
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={customerWaLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2.5 rounded-xl transition shadow-sm active:scale-95"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>Chat WA Pelanggan</span>
            </a>

            <button
              type="button"
              onClick={handleCopyTrackLink}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3.5 py-2.5 rounded-xl transition active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                  <span className="text-emerald-700">Link Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Salin Link Tracking</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold px-5 py-2.5 bg-charcoal-900 hover:bg-black text-white rounded-xl transition shadow-sm active:scale-95 text-center"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
