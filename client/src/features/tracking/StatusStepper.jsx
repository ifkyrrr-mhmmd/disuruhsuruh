import React from 'react';
import { Check, Clock, XCircle } from 'lucide-react';

const STATUS_DESCRIPTIONS = {
  PENDING_REVIEW: 'Admin sedang meninjau detail pesanan dan memilih mitra terdekat.',
  CONFIRMED: 'Pesanan disetujui dan menunggu penugasan mitra.',
  MITRA_ASSIGNED: 'Mitra telah ditugaskan dan sedang bersiap menuju lokasi.',
  IN_PROGRESS: 'Pesanan sedang dikerjakan oleh mitra di lapangan.',
  AWAITING_FINAL_PRICE: 'Mitra mengajukan penyesuaian kondisi lapangan. Admin sedang memfinalisasi harga.',
  AWAITING_PAYMENT: 'Layanan telah selesai dikerjakan. Silakan selesaikan pembayaran via Tunai (COD) atau QRIS.',
  COMPLETED: 'Pesanan telah selesai dan pembayaran lunas. Terima kasih telah menggunakan disuruhsuruh.',
};

export default function StatusStepper({ status, hasPriceAdjustment = false }) {
  const showFinalPriceStep = status === 'AWAITING_FINAL_PRICE' || hasPriceAdjustment;
  const steps = [
    { key: 'PENDING_REVIEW', label: 'Menunggu Konfirmasi Admin' },
    { key: 'MITRA_ASSIGNED', label: 'Mitra Ditugaskan' },
    { key: 'IN_PROGRESS', label: 'Sedang Dikerjakan' },
    ...(showFinalPriceStep ? [{ key: 'AWAITING_FINAL_PRICE', label: 'Finalisasi Harga Admin' }] : []),
    { key: 'AWAITING_PAYMENT', label: 'Tagihan Final & Pembayaran' },
    { key: 'COMPLETED', label: 'Selesai & Lunas' },
  ];

  const getActiveIndex = () => {
    const idx = steps.findIndex((st) => st.key === status);
    if (idx !== -1) return idx;
    if (status === 'CONFIRMED' || status === 'PAYMENT_CONFIRMED') return 0;
    return -1;
  };

  const isExpired = status === 'EXPIRED';
  const isCancelled = status?.startsWith('CANCELLED');
  const isRefundState = status === 'REFUND_REQUESTED' || status === 'REFUNDED';

  if (isExpired) {
    return (
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-3 text-xs text-amber-900" role="status">
        <Clock className="w-5 h-5 text-amber-700 shrink-0" />
        <div>
          <span className="font-bold block text-sm">Waktu Pembayaran Habis</span>
          <span>Hubungi admin atau muat ulang QRIS jika ingin melanjutkan pembayaran.</span>
        </div>
      </div>
    );
  }

  if (isCancelled || isRefundState) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-xs text-red-800">
        <XCircle className="w-5 h-5 text-red-600 shrink-0" />
        <div>
          <span className="font-bold block text-sm">
            {status === 'REFUNDED'
              ? 'Pesanan Telah Direfund 100%'
              : status === 'REFUND_REQUESTED'
              ? 'Pengajuan Refund Diproses Admin'
              : 'Pesanan Dibatalkan'}
          </span>
          <span className="text-red-700">
            {status === 'REFUNDED'
              ? 'Dana telah ditransfer kembali ke rekening Anda.'
              : status === 'REFUND_REQUESTED'
              ? 'Admin sedang memverifikasi rekening pengembalian dana.'
              : status === 'CANCELLED_BY_USER'
              ? 'Pesanan dibatalkan atas permintaan Anda.'
              : 'Pesanan dibatalkan oleh Admin.'}
          </span>
        </div>
      </div>
    );
  }

  const activeIndex = getActiveIndex();
  const active = steps[activeIndex];

  return (
    <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
      <div role="status">
        <h2 className="text-sm font-bold text-stone-600">Status pesanan</h2>
        <p className="mt-1 text-lg font-extrabold text-stone-900">{status === 'CONFIRMED' ? 'Pesanan dikonfirmasi' : active?.label || 'Status sedang diperbarui'}</p>
        {STATUS_DESCRIPTIONS[status] && <p className="mt-1 text-sm text-stone-700">{STATUS_DESCRIPTIONS[status]}</p>}
      </div>
      <details className="border-t border-stone-200">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold text-brand-800">Lihat tahapan pesanan</summary>
        <ol className="relative mt-2 space-y-5 pl-6">
        {steps.map((st, idx) => {
          const isDone = activeIndex > idx;
          const isCurrent = activeIndex === idx;

          return (
            <li key={st.key} aria-current={isCurrent ? "step" : undefined} className="relative flex items-start gap-3.5">
              {idx < steps.length - 1 && (
                <div
                  className={`absolute -left-[15px] top-5 -bottom-6 w-0.5 ${
                    isDone ? 'bg-brand-700' : 'bg-stone-200'
                  }`}
                />
              )}

              <div
                className={`absolute z-10 -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                  isDone
                    ? 'bg-brand-700 text-white'
                    : isCurrent
                    ? 'bg-brand-700 text-white ring-4 ring-brand-100 shadow'
                    : 'bg-white border-2 border-stone-300'
                }`}
              >
                {isDone ? (
                  <Check className="w-3 h-3 stroke-[3]" />
                ) : isCurrent ? (
                  <span className="w-2 h-2 rounded-full bg-white" />
                ) : null}
              </div>

              <div>
                <p
                  className={`text-xs sm:text-sm font-bold transition ${
                    isCurrent
                      ? 'text-brand-700'
                      : isDone
                      ? 'text-charcoal-900'
                      : 'text-stone-600 font-normal'
                  }`}
                >
                  {st.label}
                </p>
              </div>
            </li>
          );
        })}
        </ol>
      </details>
    </section>
  );
}
