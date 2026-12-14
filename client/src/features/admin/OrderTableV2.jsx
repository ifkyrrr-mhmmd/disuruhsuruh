import React from 'react';
import { Eye, Scale, Star, UserCheck, XCircle } from 'lucide-react';
import { formatRupiah } from '../../lib/utils';
import { isCleaningServiceType, PAYMENT_STATUS_LABELS } from '../order/constants';

const BADGE_MAP = {
  PENDING_REVIEW: { label: 'Perlu Ditinjau', cls: 'bg-amber-100 text-amber-800' },
  CONFIRMED: { label: 'Dikonfirmasi', cls: 'bg-blue-100 text-blue-800' },
  PAYMENT_CONFIRMED: { label: 'Pembayaran Dikonfirmasi', cls: 'bg-blue-100 text-blue-800' },
  MITRA_ASSIGNED: { label: 'Mitra Ditugaskan', cls: 'bg-blue-100 text-blue-800' },
  IN_PROGRESS: { label: 'Dikerjakan', cls: 'bg-purple-100 text-purple-800' },
  AWAITING_FINAL_PRICE: { label: 'Butuh Finalisasi', cls: 'bg-red-100 text-red-800' },
  AWAITING_PAYMENT: { label: 'Menunggu Bayar', cls: 'bg-orange-100 text-orange-800' },
  COMPLETED: { label: 'Selesai', cls: 'bg-emerald-100 text-emerald-800' },
  REFUND_REQUESTED: { label: 'Butuh Refund', cls: 'bg-red-100 text-red-800' },
  REFUNDED: { label: 'Direfund', cls: 'bg-stone-200 text-stone-700' },
  CANCELLED_BY_USER: { label: 'Batal (User)', cls: 'bg-stone-100 text-stone-600' },
  CANCELLED_BY_ADMIN: { label: 'Batal (Admin)', cls: 'bg-stone-100 text-stone-600' },
  EXPIRED: { label: 'Kedaluwarsa', cls: 'bg-amber-100 text-amber-800' },
};

const TERMINAL_STATUSES = ['COMPLETED', 'CANCELLED_BY_USER', 'CANCELLED_BY_ADMIN', 'REFUNDED'];

export default function OrderTableV2({
  orders,
  onViewDetail,
  onAssignMitra,
  onFinalizePrice,
  onCancelOrder,
}) {
  if (!orders || orders.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-stone-500 text-xs">
        Belum ada pesanan pada filter ini.
      </div>
    );
  }

  return (
    <div className="lg:bg-white lg:rounded-2xl lg:border lg:border-stone-200 lg:shadow-sm lg:overflow-hidden">
      <div className="lg:overflow-x-auto">
        <table className="block lg:table w-full text-left border-collapse text-xs">
          <thead className="hidden lg:table-header-group">
            <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider font-bold text-[10px]">
              <th className="py-3 px-4">Resi / Waktu</th>
              <th className="py-3 px-4">Layanan</th>
              <th className="py-3 px-4">Pelanggan</th>
              <th className="py-3 px-4">Tujuan & Mitra</th>
              <th className="py-3 px-4">Tagihan</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="block space-y-3 lg:table-row-group lg:space-y-0 lg:divide-y divide-stone-100 font-medium text-stone-700">
            {orders.map((order) => {
              const badge = BADGE_MAP[order.status] || {
                label: order.status,
                cls: 'bg-stone-100 text-stone-600',
              };
              const mitraLabel = order.mitra_user_name || order.assigned_mitra_name;
              const canAssign = ['PENDING_REVIEW', 'CONFIRMED', 'MITRA_ASSIGNED'].includes(order.status);
              const needsFinalize = order.status === 'AWAITING_FINAL_PRICE';
              const canCancel = !TERMINAL_STATUSES.includes(order.status);
              const isFinal = ['AWAITING_PAYMENT', 'COMPLETED'].includes(order.status);
              const reimbursement = Number(order.items_reimbursement_amount) || 0;
              const servicePrice = needsFinalize ? order.mitra_predicted_price : order.final_price;
              const waitingForPrice = servicePrice == null || (isCleaningServiceType(order.service_type) && !Number(servicePrice));

              return (
                <tr key={order.id} className="grid grid-cols-2 gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm [overflow-wrap:anywhere] lg:table-row lg:border-0 lg:shadow-none lg:hover:bg-stone-50/80 transition">
                  <td className="max-lg:row-start-2 max-lg:col-start-1 lg:py-3.5 lg:px-4">
                    <span className="font-mono font-bold text-charcoal-900 block">{order.nano_id}</span>
                    <span className="text-[10px] text-stone-500 block mt-0.5">
                      {new Date(order.created_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Makassar',
                      })}{' '}
                      WITA
                    </span>
                  </td>

                  <td className="lg:py-3.5 lg:px-4 capitalize max-lg:row-start-1 max-lg:col-start-1 max-lg:[&>span:first-child]:text-base">
                    <span className="font-bold text-stone-800 block">
                      {order.service_type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10px] text-stone-500 block">
                      {order.payment_method === 'QRIS_DIGITAL' ? 'QRIS' : 'COD'} ({PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status})
                    </span>
                  </td>

                  <td className="lg:py-3.5 lg:px-4 lg:max-w-[170px] max-lg:row-start-3 max-lg:col-start-1">
                    <span className="font-bold text-stone-800 block">{order.customer_name}</span>
                    <span className="text-[11px] text-stone-500 font-mono block">{order.customer_phone}</span>
                  </td>

                  <td className="col-span-2 lg:py-3.5 lg:px-4 lg:max-w-[210px]">
                    <span className="lg:truncate block font-semibold" title={order.dropoff_address}>
                      {order.dropoff_address}
                    </span>
                    <span className="text-[10px] text-stone-500 block">
                      {order.dropoff_district || 'Samarinda'} · {order.distance_km} km
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 block mt-0.5">
                      Mitra: {mitraLabel || 'Belum ditugaskan'}
                    </span>
                  </td>

                  <td className="max-lg:col-start-2 max-lg:row-start-2 max-lg:row-span-2 max-lg:text-right space-y-1 lg:py-3.5 lg:px-4 lg:whitespace-nowrap">
                    <span className="block font-semibold">
                      {needsFinalize ? 'Ajuan jasa' : isFinal ? 'Jasa final' : 'Biaya jasa'}{' '}
                      {waitingForPrice ? '· Menunggu Admin' : formatRupiah(servicePrice)}
                    </span>
                    {order.service_type === 'titip_beli' && (
                      <span className="block text-stone-600">
                        Belanja {isFinal || reimbursement > 0 ? formatRupiah(reimbursement) : 'belum diinput'}
                      </span>
                    )}
                    {isFinal && !waitingForPrice && (
                      <span className="block font-black text-brand-700">
                        Total {formatRupiah(Number(servicePrice) + reimbursement)}
                      </span>
                    )}
                  </td>

                  <td className="col-start-2 row-start-1 text-right lg:text-left lg:py-3.5 lg:px-4 lg:whitespace-nowrap">
                    <span className={`inline-block font-bold px-2.5 py-1 rounded-full text-[11px] ${badge.cls}`}>
                      {badge.label}
                    </span>
                    {order.status === 'COMPLETED' && (
                      <span className="mt-1 flex flex-wrap items-center justify-end gap-1 text-xs font-semibold text-stone-600 lg:justify-start">
                        {order.review ? (
                          <>
                            <Star aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-500" />
                            {order.review.rating}/5
                            {order.review.sentiment === 'positive' && <span className="text-emerald-700">Positif</span>}
                            {order.review.sentiment === 'negative' && <span className="text-rose-700">Negatif</span>}
                            {order.review.has_text && !order.review.sentiment && <span>Menunggu hasil</span>}
                            {order.review.needs_manual_review && <span className="w-full text-amber-800">Perlu ditinjau</span>}
                          </>
                        ) : 'Belum dinilai'}
                      </span>
                    )}
                  </td>

                  <td className="col-span-2 border-t pt-3 lg:border-0 lg:py-3.5 lg:px-4 text-right">
                    <div className="flex items-center gap-1.5 flex-wrap lg:justify-end [&>button]:min-h-11 max-lg:[&>button]:flex-auto max-lg:[&>button]:justify-center lg:[&>button]:min-h-0">
                      {needsFinalize && (
                        <button
                          type="button"
                          onClick={() => onFinalizePrice(order)}
                          className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-2.5 py-1.5 rounded-lg shadow-sm"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span>Finalisasi Harga</span>
                        </button>
                      )}

                      {canAssign && (
                        <button
                          type="button"
                          onClick={() => onAssignMitra(order)}
                          className="inline-flex items-center gap-1 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-2.5 py-1.5 rounded-lg shadow-sm"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{order.status === 'MITRA_ASSIGNED' ? 'Ganti Mitra' : 'Tugaskan Mitra'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onViewDetail(order)}
                        className="inline-flex items-center gap-1 py-1.5 px-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition font-bold text-xs"
                        aria-label={`Lihat rincian ${order.nano_id}`}
                      >
                        <Eye className="w-3.5 h-3.5 text-stone-500" />
                        <span>Rincian</span>
                      </button>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => onCancelOrder(order)}
                          title="Batalkan pesanan"
                          aria-label={`Batalkan pesanan ${order.nano_id}`}
                          className="p-1.5 text-stone-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
