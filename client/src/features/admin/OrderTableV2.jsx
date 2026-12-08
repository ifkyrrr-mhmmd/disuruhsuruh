import React from 'react';
import { formatRupiah } from '../../lib/utils';
import { CUSTOMER_SERVICES } from '../order/constants';

const STATUS = {
  PENDING_REVIEW: 'Menunggu konfirmasi',
  CONFIRMED: 'Dikonfirmasi',
  MITRA_ASSIGNED: 'Mitra ditugaskan',
  IN_PROGRESS: 'Sedang dikerjakan',
  AWAITING_FINAL_PRICE: 'Perlu finalisasi',
  AWAITING_PAYMENT: 'Menunggu pembayaran',
  COMPLETED: 'Selesai',
  REFUND_REQUESTED: 'Pengembalian diajukan',
  REFUNDED: 'Dana dikembalikan',
  CANCELLED_BY_USER: 'Dibatalkan pelanggan',
  CANCELLED_BY_ADMIN: 'Dibatalkan Admin',
  EXPIRED: 'Kedaluwarsa',
};

const PAYMENT_STATUS = { UNPAID: 'Belum dibayar', PAID: 'Lunas', EXPIRED: 'Kedaluwarsa', REFUNDED: 'Dikembalikan' };
const ASSIGNABLE = ['PENDING_REVIEW', 'CONFIRMED', 'MITRA_ASSIGNED'];
const TERMINAL = ['COMPLETED', 'CANCELLED_BY_USER', 'CANCELLED_BY_ADMIN', 'REFUNDED'];
const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' });
const actionClass = 'inline-flex min-h-11 items-center justify-center rounded-lg px-3 py-1.5 text-sm font-bold';

function OrderActions({ order, onViewDetail, onAssignMitra, onFinalizePrice, onCancelOrder }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {order.status === 'AWAITING_FINAL_PRICE' && (
        <button type="button" onClick={() => onFinalizePrice(order)} className={actionClass + ' bg-brand-700 text-white hover:bg-brand-800'}>
          Finalisasi harga
        </button>
      )}
      {ASSIGNABLE.includes(order.status) && (
        <button type="button" onClick={() => onAssignMitra(order)} className={actionClass + ' bg-brand-700 text-white hover:bg-brand-800'}>
          {order.status === 'MITRA_ASSIGNED' ? 'Ganti mitra' : 'Tugaskan mitra'}
        </button>
      )}
      <button type="button" onClick={() => onViewDetail(order)} aria-label={'Rincian pesanan ' + order.nano_id} className={actionClass + ' bg-stone-100 text-stone-800 hover:bg-stone-200'}>
        Rincian
      </button>
      {!TERMINAL.includes(order.status) && (
        <button type="button" onClick={() => onCancelOrder(order)} aria-label={'Batalkan pesanan ' + order.nano_id} className={actionClass + ' text-red-800 hover:bg-red-50'}>
          Batalkan
        </button>
      )}
    </div>
  );
}

function Receipt({ order }) {
  const timestamp = Date.parse(order.created_at);
  return (
    <>
      <span className="block break-all font-mono text-sm font-bold text-stone-900">{order.nano_id}</span>
      {Number.isFinite(timestamp) && <span className="text-xs text-stone-600">{timeFormatter.format(timestamp)} WITA</span>}
    </>
  );
}

function Amount({ order }) {
  const reimbursement = Number(order.items_reimbursement_amount) || 0;
  return (
    <>
      <span className="block font-bold tabular-nums text-brand-800">{formatRupiah((Number(order.final_price) || 0) + reimbursement)}</span>
      {reimbursement > 0 && <span className="block text-xs text-stone-600">Termasuk belanja {formatRupiah(reimbursement)}</span>}
      {order.mitra_predicted_price && order.status === 'AWAITING_FINAL_PRICE' && (
        <span className="block text-xs text-stone-700">Ajuan mitra {formatRupiah(order.mitra_predicted_price)}</span>
      )}
    </>
  );
}

export default function OrderTableV2({ orders = [], ...actions }) {
  if (!orders.length) {
    return <p className="rounded-xl border border-stone-200 bg-white px-4 py-8 text-center text-sm text-stone-700">Belum ada pesanan pada filter ini.</p>;
  }

  return (
    <>
      <ul aria-label="Daftar pesanan" className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white lg:hidden">
        {orders.map((order) => {
          const service = CUSTOMER_SERVICES.find(({id}) => id === order.service_type)?.title || 'Layanan lainnya';
          return (
            <li key={order.id} className="min-w-0 space-y-2 p-3.5">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <div><Receipt order={order} /></div>
                <span className="self-start rounded-md bg-stone-100 px-2 py-1 text-xs font-bold text-stone-800">{STATUS[order.status] || order.status}</span>
              </div>
              <p className="break-words text-sm font-bold text-stone-900">{service}</p>
              <p className="break-words text-sm text-stone-700">{order.customer_name}{order.dropoff_district ? ' · ' + order.dropoff_district : ''}</p>
              <Amount order={order} />
              <OrderActions order={order} {...actions} />
            </li>
          );
        })}
      </ul>

      <div className="hidden w-full overflow-x-auto rounded-xl border border-stone-200 bg-white lg:block" role="region" aria-label="Tabel pesanan" tabIndex={0}>
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-stone-100 text-stone-700">
            <tr>
              {['Resi / waktu', 'Layanan', 'Pelanggan', 'Tujuan dan mitra', 'Tagihan', 'Status', 'Aksi'].map((header) => (
                <th scope="col" key={header} className="px-3 py-3">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 text-stone-800">
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="px-3 py-3"><Receipt order={order} /></td>
                <td className="px-3 py-3">
                  {CUSTOMER_SERVICES.find(({id}) => id === order.service_type)?.title || 'Layanan lainnya'}
                  <span className="block text-xs text-stone-600">{order.payment_method === 'QRIS_DIGITAL' ? 'QRIS' : 'Tunai'} · {PAYMENT_STATUS[order.payment_status] || 'Status belum tersedia'}</span>
                </td>
                <td className="break-words px-3 py-3">
                  {order.customer_name}
                  <span className="block text-xs text-stone-600">{order.customer_phone}</span>
                </td>
                <td className="max-w-56 break-words px-3 py-3">
                  {order.dropoff_address}
                  <span className="block text-xs text-stone-600">{order.mitra_user_name || order.assigned_mitra_name || 'Mitra belum ditugaskan'}</span>
                </td>
                <td className="px-3 py-3"><Amount order={order} /></td>
                <td className="px-3 py-3 text-xs font-bold">{STATUS[order.status] || order.status}</td>
                <td className="px-3 py-3"><OrderActions order={order} {...actions} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
