import React, { useState } from 'react';
import { Banknote, QrCode } from 'lucide-react';
import QRISContainer from '../../components/tracking/QRISContainer';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';
import api from '../../lib/api';

export default function TrackingPaymentSection({ order, onRefresh, onError }) {
  const [pendingMethod, setPendingMethod] = useState(null);
  const [isSwitching, setIsSwitching] = useState(false);

  if (order.status !== 'AWAITING_PAYMENT') return null;

  const payment = order.payment || {};
  const activeMethod = payment.method || order.payment_method || 'COD';
  const totalAmount = Number(payment.amount ?? order.pricing?.total_payable ?? order.final_price) || 0;
  const canSwitch = order.can_switch_payment !== false && payment.status !== 'PAID';

  const confirmSwitch = async () => {
    if (!pendingMethod) return;
    try {
      setIsSwitching(true);
      await api.patch(`/orders/${order.nano_id}/payment-method`, {
        payment_method: pendingMethod,
        expected_status: 'AWAITING_PAYMENT',
      });
      setPendingMethod(null);
      await onRefresh();
    } catch (err) {
      setPendingMethod(null);
      onError(err.message || 'Gagal mengganti metode pembayaran.');
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <div className="space-y-4">
      {canSwitch && (
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
          <div>
            <span className="text-xs font-bold text-charcoal-900 block">
              Pilih atau Tukar Metode Pembayaran
            </span>
            <span className="text-[11px] text-stone-500">
              Anda bebas memilih pembayaran Tunai (COD) atau QRIS sebelum pembayaran lunas.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={activeMethod === 'COD' || isSwitching}
              onClick={() => setPendingMethod('COD')}
              className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                activeMethod === 'COD'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                  : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Banknote className="w-4 h-4 text-emerald-600" />
              <span>{activeMethod === 'COD' ? 'Aktif: Tunai (COD)' : 'Ganti ke Tunai'}</span>
            </button>

            <button
              type="button"
              disabled={activeMethod === 'QRIS_DIGITAL' && Boolean(payment.qris_qr_url) && isSwitching}
              onClick={() => setPendingMethod('QRIS_DIGITAL')}
              className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                activeMethod === 'QRIS_DIGITAL'
                  ? 'bg-brand-50 border-brand-500 text-brand-900'
                  : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <QrCode className="w-4 h-4 text-brand-600" />
              <span>{activeMethod === 'QRIS_DIGITAL' ? 'Muat Ulang QRIS' : 'Bayar via QRIS'}</span>
            </button>
          </div>
        </div>
      )}

      {activeMethod === 'QRIS_DIGITAL' ? (
        <QRISContainer
          nanoId={order.nano_id}
          qrisUrl={payment.qris_qr_url || order.qris_qr_url}
          finalPrice={totalAmount}
          expiryAt={payment.expires_at || order.payment_expiry_at}
          onPaymentSuccess={onRefresh}
        />
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900">
          <p className="font-bold text-sm">Siapkan Pembayaran Tunai (COD)</p>
          <p className="mt-1">
            Serahkan uang pas sesuai total tagihan kepada mitra. Mitra akan mengonfirmasi pelunasan langsung di aplikasi.
          </p>
        </div>
      )}

      <ModernConfirmDialog
        isOpen={Boolean(pendingMethod)}
        title={pendingMethod === 'QRIS_DIGITAL' ? 'Gunakan Pembayaran QRIS?' : 'Ganti ke Pembayaran Tunai (COD)?'}
        message={
          pendingMethod === 'QRIS_DIGITAL'
            ? 'Sistem akan menerbitkan kode QRIS dinamis baru yang berlaku selama 15 menit.'
            : 'Tagihan QRIS sebelumnya akan dinonaktifkan dan Anda membayar tunai langsung ke mitra.'
        }
        confirmLabel="Ya, Ubah Metode"
        cancelLabel="Batal"
        isLoading={isSwitching}
        onConfirm={confirmSwitch}
        onCancel={() => setPendingMethod(null)}
      />
    </div>
  );
}
