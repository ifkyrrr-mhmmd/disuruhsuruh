import React from 'react';
import { Star } from 'lucide-react';
import { Actions, services } from './Controls';
import { createWaLink, formatRupiah } from '../../lib/utils';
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
  REFUND_REQUESTED: { label: 'Arsip pengajuan', cls: 'bg-red-100 text-red-800' },
  REFUNDED: { label: 'Dana dikembalikan', cls: 'bg-stone-200 text-stone-700' },
  CANCELLED_BY_USER: { label: 'Batal (User)', cls: 'bg-stone-100 text-stone-600' },
  CANCELLED_BY_ADMIN: { label: 'Batal (Admin)', cls: 'bg-stone-100 text-stone-600' },
  EXPIRED: { label: 'Kedaluwarsa', cls: 'bg-amber-100 text-amber-800' },
};

const TERMINAL_STATUSES = ['COMPLETED', 'CANCELLED_BY_USER', 'CANCELLED_BY_ADMIN', 'REFUNDED'];

export default function OrderTable({ orders, onViewDetail, onAssignMitra, onFinalizePrice, onCancelOrder }) {
  const [notice, setNotice] = React.useState('');
  async function copy(id) {
    try {
      await navigator.clipboard.writeText(id);
      setNotice('Resi disalin');
    } catch {
      setNotice('Tidak bisa menyalin resi');
    }
    setTimeout(() => setNotice(''), 2000);
  }
  if (!orders || orders.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-stone-500 text-xs">
        Belum ada pesanan pada filter ini.
      </div>
    );
  }

  return (
    <div className="xl:bg-white xl:rounded-2xl xl:border xl:border-stone-200 xl:shadow-sm xl:overflow-hidden">
      {notice && (
        <span
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-stone-900 px-4 py-3 text-sm text-white"
        >
          {notice}
        </span>
      )}
      <div className="xl:overflow-x-auto">
        <table className="block xl:table w-full text-left border-collapse text-xs">
          <thead className="hidden xl:table-header-group">
            <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider font-bold text-[11px]">
              <th className="py-3 px-4">Resi / Waktu</th>
              <th className="py-3 px-4">Layanan</th>
              <th className="py-3 px-4">Pelanggan</th>
              <th className="py-3 px-4">Tujuan & Mitra</th>
              <th className="py-3 px-4 text-right">Tagihan</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="block space-y-3 xl:table-row-group xl:space-y-0 xl:divide-y divide-stone-100 font-medium text-stone-700">
            {orders.map((order) => {
              const badge = BADGE_MAP[order.status] || {
                label: order.status,
                cls: 'bg-stone-100 text-stone-600',
              };
              const mitraLabel = [order.mitra_user_name || order.assigned_mitra_name, ...(order.member_names || [])].filter(Boolean).join(', ');
              const canAssign = ['PENDING_REVIEW', 'CONFIRMED', 'MITRA_ASSIGNED'].includes(order.status);
              const needsFinalize = order.status === 'AWAITING_FINAL_PRICE';
              const canCancel = !TERMINAL_STATUSES.includes(order.status);
              const isFinal = ['AWAITING_PAYMENT', 'COMPLETED'].includes(order.status);
              const reimbursement = Number(order.items_reimbursement_amount) || 0;
              const servicePrice = needsFinalize ? order.mitra_predicted_price : order.final_price;
              const waitingForPrice =
                servicePrice == null || (isCleaningServiceType(order.service_type) && !Number(servicePrice));

              return (
                <tr
                  key={order.id}
                  className="grid grid-cols-2 gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm [overflow-wrap:anywhere] xl:table-row xl:border-0 xl:shadow-none xl:hover:bg-stone-50/80 transition"
                >
                  <td className="max-xl:row-start-2 max-xl:col-start-1 xl:py-3.5 xl:px-4">
                    <span className="font-mono xl:whitespace-nowrap font-bold text-charcoal-900 block">
                      {order.nano_id}
                    </span>
                    <span className="text-[11px] text-stone-500 block mt-0.5">
                      {new Date(order.created_at).toLocaleTimeString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Makassar',
                      })}{' '}
                      WITA
                    </span>
                  </td>

                  <td className="xl:py-3.5 xl:px-4 capitalize max-xl:row-start-1 max-xl:col-start-1 max-xl:[&>span:first-child]:text-base">
                    <span className="font-bold text-stone-800 block">
                      {services[order.service_type] || order.service_type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[11px] text-stone-500 block">
                      {order.payment_method === 'QRIS_DIGITAL' ? 'QRIS' : 'COD'} (
                      {PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status})
                    </span>
                  </td>

                  <td className="xl:py-3.5 xl:px-4 xl:max-w-[170px] max-xl:row-start-3 max-xl:col-start-1">
                    <span className="font-bold text-stone-800 block">{order.customer_name}</span>
                    <span className="text-[11px] text-stone-500 font-mono block xl:whitespace-nowrap">{order.customer_phone}</span>
                  </td>

                  <td className="col-span-2 xl:py-3.5 xl:px-4 xl:max-w-[210px]">
                    <span className="xl:truncate block font-semibold" title={order.dropoff_address}>
                      {order.dropoff_address}
                    </span>
                    <span className="text-[11px] text-stone-500 block">
                      {order.dropoff_district || 'Samarinda'} · {order.distance_km} km
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 block mt-0.5">
                      Mitra: {mitraLabel || 'Belum ditugaskan'}
                    </span>
                  </td>

                  <td className="max-xl:col-start-2 max-xl:row-start-2 max-xl:row-span-2 max-xl:text-right space-y-1 xl:py-3.5 xl:px-4 xl:whitespace-nowrap text-right">
                    <span className="block font-semibold">
                      {needsFinalize ? 'Ajuan jasa' : isFinal ? '' : 'Biaya jasa'}{' '}
                      {waitingForPrice ? '· Menunggu Admin' : formatRupiah(servicePrice)}
                    </span>
                    {order.service_type === 'titip_beli' && (
                      <span className="block text-stone-600">
                        Belanja {isFinal || reimbursement > 0 ? formatRupiah(reimbursement) : 'belum diisi'}
                      </span>
                    )}
                    {isFinal && reimbursement > 0 && !waitingForPrice && (
                      <span className="block font-black text-brand-700">
                        Total {formatRupiah(Number(servicePrice) + reimbursement)}
                      </span>
                    )}
                  </td>

                  <td className="col-start-2 row-start-1 text-right xl:text-left xl:py-3.5 xl:px-4 xl:whitespace-nowrap">
                    <span
                      className={`inline-block font-bold px-2.5 py-1 rounded-full text-[11px] ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    {order.review && (
                      <span className="mt-1 flex items-center justify-end gap-1 xl:justify-start">
                        <Star size={14} className="fill-amber-400 text-amber-500" />
                        {order.review.rating}/5
                      </span>
                    )}
                  </td>
                  <td className="col-span-2 border-t pt-3 xl:border-0 xl:p-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        className={'ds-btn max-xl:flex-1 ' + (needsFinalize || canAssign ? 'primary' : '')}
                        onClick={() =>
                          (needsFinalize ? onFinalizePrice : canAssign ? onAssignMitra : onViewDetail)(order)
                        }
                      >
                        {needsFinalize
                          ? 'Finalisasi'
                          : canAssign
                            ? order.status === 'MITRA_ASSIGNED'
                              ? 'Ganti mitra'
                              : 'Tugaskan'
                            : 'Rincian'}
                      </button>
                      <Actions
                        label={'Menu pesanan ' + order.nano_id}
                        items={[
                          (canAssign || needsFinalize) && ['Rincian', () => onViewDetail(order)],
                          ['Salin resi', () => copy(order.nano_id)],
                          order.customer_phone && [
                            'Chat WhatsApp',
                            () =>
                              window.open(createWaLink(order.customer_phone), '_blank', 'noopener,noreferrer'),
                          ],
                          canCancel && ['Batalkan pesanan', () => onCancelOrder(order), true],
                        ]}
                      />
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
