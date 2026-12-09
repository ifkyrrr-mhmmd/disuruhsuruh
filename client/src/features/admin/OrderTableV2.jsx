import React from 'react';
import { Eye, Scale, UserCheck, XCircle } from 'lucide-react';
import { formatRupiah } from '../../lib/utils';
import { isCleaningServiceType } from '../order/constants';

const BADGE_MAP = {
  PENDING_REVIEW: { label: 'Pending Review', cls: 'bg-amber-100 text-amber-800' },
  CONFIRMED: { label: 'Dikonfirmasi', cls: 'bg-blue-100 text-blue-800' },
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
      <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-stone-400 text-xs">
        Belum ada pesanan pada filter ini.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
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
          <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
            {orders.map((order) => {
              const badge = BADGE_MAP[order.status] || {
                label: order.status,
                cls: 'bg-stone-100 text-stone-600',
              };
              const mitraLabel = order.mitra_user_name || order.assigned_mitra_name;
              const canAssign = ['PENDING_REVIEW', 'CONFIRMED', 'MITRA_ASSIGNED'].includes(order.status);
              const needsFinalize = order.status === 'AWAITING_FINAL_PRICE';
              const canCancel = !TERMINAL_STATUSES.includes(order.status);
              const reimbursement = Number(order.items_reimbursement_amount) || 0;
              const finalPrice = Number(order.final_price) || 0;
              const waitingForCleaningPrice = isCleaningServiceType(order.service_type)
                && (!finalPrice || (needsFinalize && order.mitra_predicted_price == null));

              return (
                <tr key={order.id} className="hover:bg-stone-50/80 transition">
                  <td className="py-3.5 px-4">
                    <span className="font-mono font-bold text-charcoal-900 block">{order.nano_id}</span>
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      {new Date(order.created_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Makassar',
                      })}{' '}
                      WITA
                    </span>
                  </td>

                  <td className="py-3.5 px-4 capitalize">
                    <span className="font-bold text-stone-800 block">
                      {order.service_type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10px] text-stone-400 block">
                      {order.payment_method === 'QRIS_DIGITAL' ? 'QRIS' : 'COD'} ({order.payment_status})
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    <span className="font-bold text-stone-800 block">{order.customer_name}</span>
                    <span className="text-[11px] text-stone-400 font-mono block">{order.customer_phone}</span>
                  </td>

                  <td className="py-3.5 px-4 max-w-[210px]">
                    <span className="truncate block" title={order.dropoff_address}>
                      {order.dropoff_address}
                    </span>
                    <span className="text-[10px] text-stone-500 block">
                      {order.dropoff_district || 'Samarinda'} · {order.distance_km} km
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 block mt-0.5">
                      Mitra: {mitraLabel || 'Belum ditugaskan'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="font-extrabold text-brand-600 block text-sm">
                      {waitingForCleaningPrice ? 'Harga belum ditentukan' : formatRupiah(finalPrice + reimbursement)}
                    </span>
                    {reimbursement > 0 && (
                      <span className="text-[10px] text-stone-500 block">
                        +Talangan {formatRupiah(reimbursement)}
                      </span>
                    )}
                    {order.mitra_predicted_price && order.status === 'AWAITING_FINAL_PRICE' && (
                      <span className="text-[10px] font-bold text-amber-700 block">
                        Ajuan: {formatRupiah(order.mitra_predicted_price)}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`font-bold px-2.5 py-1 rounded-full text-[11px] ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5 flex-wrap">
                      {needsFinalize && (
                        <button
                          type="button"
                          onClick={() => onFinalizePrice(order)}
                          className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-2.5 py-1.5 rounded-lg shadow-sm"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span>Finalisasi</span>
                        </button>
                      )}

                      {canAssign && (
                        <button
                          type="button"
                          onClick={() => onAssignMitra(order)}
                          className="inline-flex items-center gap-1 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-2.5 py-1.5 rounded-lg shadow-sm"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{order.status === 'MITRA_ASSIGNED' ? 'Ganti Mitra' : 'Tugaskan'}</span>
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
                          className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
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
