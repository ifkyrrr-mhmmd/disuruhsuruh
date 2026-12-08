import React, { useCallback, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bike,
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import api from '../../lib/api';
import { usePolling } from '../../hooks/usePolling';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import StatusStepper from './StatusStepper';
import TrackingPricingCard from './TrackingPricingCard';
import TrackingPaymentSection from './TrackingPaymentSection';
import WhatsAppSmartButton from '../../components/tracking/WhatsAppSmartButton';
import RefundClaimModal from '../../components/tracking/RefundClaimModal';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';
import ModernAlertDialog from '../../components/ui/ModernAlertDialog';
import FloatingChatWidget from '../chat/FloatingChatWidget';

export default function TrackingPage() {
  const { nanoId } = useParams();
  return <TrackingOrder key={nanoId} nanoId={nanoId} />;
}

function TrackingOrder({ nanoId }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [actionError, setActionError] = useState(null);
  const previousStatusRef = useRef(null);
  const latestRequest = useRef(0);
  const { play } = useAudioAlert();

  const fetchOrder = useCallback(
    async (isManual = false) => {
      const request = ++latestRequest.current;
      try {
        if (isManual) setLoading(true);
        const res = await api.get(`/orders/${nanoId}`);
        const fresh = res.data?.data;
        if (request !== latestRequest.current) return;
        if (fresh) {
          if (previousStatusRef.current && previousStatusRef.current !== fresh.status) {
            play('chime');
          }
          previousStatusRef.current = fresh.status;
          setOrder(fresh);
          setError(null);
        } else {
          setError('unavailable');
        }
      } catch (err) {
        if (request !== latestRequest.current) return;
        if (err.status === 404) setOrder(null);
        setError(err.status === 404 ? 'missing' : 'unavailable');
      } finally {
        if (request === latestRequest.current) setLoading(false);
      }
    },
    [nanoId, play]
  );

  usePolling(fetchOrder, 6000, { enabled: Boolean(nanoId), immediate: true });

  const handleCancelOrder = async () => {
    try {
      setIsCancelling(true);
      await api.patch(`/orders/${nanoId}/cancel`, { expected_status: 'PENDING_REVIEW' });
      setShowCancelConfirm(false);
      await fetchOrder();
    } catch (err) {
      setShowCancelConfirm(false);
      setActionError(err.message || 'Pesanan gagal dibatalkan.');
    } finally {
      setIsCancelling(false);
    }
  };

  const copyResi = async () => {
    try {
      await navigator.clipboard.writeText(nanoId);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 2000);
    } catch {
      setActionError('Nomor resi belum tersalin. Pilih dan salin nomor yang tampil.');
    }
  };

  if (loading && !order) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-xs text-stone-600 font-bold mt-3">Memuat data pelacakan {nanoId}...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-6 flex flex-col items-center justify-center text-center max-w-md mx-auto">
        <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-charcoal-900">
          {error === 'missing' ? 'Pesanan tidak ditemukan' : 'Pelacakan belum bisa dimuat'}
        </h1>
        <p className="mt-2 mb-4 break-all text-sm text-stone-700">
          {error === 'missing' ? 'Periksa kembali nomor resi ' + nanoId + '.' : 'Coba lagi untuk melihat status pesanan terbaru.'}
        </p>
        {error !== 'missing' && (
          <button type="button" onClick={() => fetchOrder(true)} className="mb-2 min-h-11 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white">
            Coba lagi
          </button>
        )}
        <Link
          to="/#lacak"
          className="inline-flex min-h-11 items-center px-4 text-sm font-bold text-brand-800 hover:underline"
        >
          Masukkan nomor resi
        </Link>
      </div>
    );
  }

  const customerLabel = order.customer_name_masked || order.customer_name;
  const mitraName = order.mitra_name || order.assigned_mitra?.name;
  const paymentStatus = order.payment?.status || order.payment_status;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-charcoal-900 pb-20">
      <header className="bg-white border-b border-stone-200">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-charcoal-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Beranda</span>
          </Link>
          <button
            type="button"
            onClick={() => fetchOrder(true)}
            disabled={loading}
            className="flex items-center gap-1 text-xs text-stone-600 hover:text-charcoal-900 bg-stone-100 px-2.5 py-1.5 rounded-lg transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{loading ? 'Memuat…' : 'Muat ulang'}</span>
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-6 space-y-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">Lacak pesanan</h1>
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <p>Status terakhir masih tampil. Pembaruan belum berhasil.</p>
            <button type="button" onClick={() => fetchOrder(true)} disabled={loading} className="min-h-11 rounded-lg bg-white px-3 font-bold">
              Coba lagi
            </button>
          </div>
        )}
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold text-stone-600 uppercase tracking-wider block">
              Nomor Resi Pelacakan
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="break-all text-xl font-extrabold text-brand-800 tracking-tight font-mono">
                {order.nano_id}
              </span>
              <button
                type="button"
                onClick={copyResi}
                aria-label="Salin nomor resi"
                className="p-1.5 text-stone-600 hover:text-charcoal-900 rounded-lg hover:bg-stone-100 transition"
              >
                {isCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:items-end">
            <span className="text-[11px] text-stone-600 font-medium">Pemesan:</span>
            <span className="text-xs font-bold text-charcoal-900">
              {customerLabel} ({order.customer_phone_masked})
            </span>
          </div>
        </div>

        <TrackingPaymentSection
          order={order}
          onRefresh={() => fetchOrder()}
          onError={(msg) => setActionError(msg)}
        />

        <StatusStepper
          status={order.status}
          hasPriceAdjustment={Boolean(order.pricing?.has_price_change)}
        />

        {mitraName && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                Mitra Bertugas
              </span>
              <span className="text-sm font-extrabold text-emerald-950">{mitraName}</span>
            </div>
          </div>
        )}

        <TrackingPricingCard order={order} />

        {order.status === 'PENDING_REVIEW' && (
          <button
            type="button"
            onClick={() => setShowCancelConfirm(true)}
            className="w-full py-3 rounded-xl border border-red-200 bg-white text-red-700 hover:bg-red-50 font-bold text-xs transition active:scale-95"
          >
            Batalkan Pesanan
          </button>
        )}

        <WhatsAppSmartButton nanoId={order.nano_id} smartLink={order.whatsapp_smart_link} />
        <FloatingChatWidget />

        {order.service_type === 'titip_beli' &&
          paymentStatus === 'PAID' &&
          ['CONFIRMED', 'MITRA_ASSIGNED', 'IN_PROGRESS'].includes(order.status) && (
            <button
              type="button"
              onClick={() => setShowRefundModal(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 font-bold text-xs shadow-sm transition"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Ajukan Refund (Jika Barang Tidak Tersedia)</span>
            </button>
          )}
      </main>

      {showRefundModal && (
        <RefundClaimModal
          nanoId={order.nano_id}
          finalPrice={order.pricing?.total_payable || order.final_price}
          onClose={() => setShowRefundModal(false)}
          onSuccess={() => {
            setShowRefundModal(false);
            fetchOrder();
          }}
        />
      )}

      <ModernConfirmDialog
        isOpen={showCancelConfirm}
        title="Batalkan Pesanan Ini?"
        message="Pembatalan mandiri hanya berlaku selama pesanan masih menunggu konfirmasi Admin."
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        variant="danger"
        isLoading={isCancelling}
        onConfirm={handleCancelOrder}
        onCancel={() => setShowCancelConfirm(false)}
      />

      <ModernAlertDialog
        isOpen={Boolean(actionError)}
        title="Pemberitahuan"
        message={actionError}
        variant="error"
        onClose={() => setActionError(null)}
      />
    </div>
  );
}
