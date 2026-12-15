import PickupCharges from './PickupCharges';
import NumericInput from '../../components/ui/NumericInput';
import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, SlidersHorizontal } from 'lucide-react';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';
import { useAdminOrderDetail } from '../../hooks/useAdminOrderDetail';
import { isCleaningServiceType } from '../order/constants';
import FinalizeOrderDetails from './FinalizeOrderDetails';

export default function FinalizePriceDialog({ order, onClose, onSuccess }) {
  const { detail, error: loadError, retry } = useAdminOrderDetail(order?.id);
  const [decision, setDecision] = useState('approve_mitra');
  const [overridePrice, setOverridePrice] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const mitraPrice = Number(detail?.mitra_predicted_price) || 0;
  const manualOnly = detail?.dynamic_payload?.needs_helper || detail?.requires_survey || !mitraPrice;

  useEffect(() => {
    setConfirmOpen(false);
    setError(null);
    setOverrideReason('');
    setDecision(manualOnly ? 'override' : 'approve_mitra');
    setOverridePrice(manualOnly ? '' : String(mitraPrice));
  }, [order?.id, manualOnly, mitraPrice]);

  if (!order) return null;

  const active = detail || order;
  const isCleaning = isCleaningServiceType(active.service_type);
  const reimbursement = Number(active.items_reimbursement_amount) || 0;
  const resolvedServicePrice = decision === 'override' ? Math.round(Number(overridePrice) || 0) : mitraPrice;
  const totalPayable = resolvedServicePrice + reimbursement;

  const handleTriggerConfirm = (event) => {
    event.preventDefault();
    setError(null);
    if (decision === 'override') {
      if (resolvedServicePrice < 1000) {
        setError('Harga jasa minimal Rp1.000.');
        return;
      }
      if (overrideReason.trim().length < 3) {
        setError('Isi alasan perubahan harga, minimal 3 karakter.');
        return;
      }
    }
    setConfirmOpen(true);
  };

  const executeFinalize = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        expected_status: 'AWAITING_FINAL_PRICE',
        expected_mitra_price: mitraPrice,
        decision,
        ...(decision === 'override'
          ? { final_price: resolvedServicePrice, price_override_reason: overrideReason.trim() }
          : {}),
      };
      await api.patch(`/admin/orders/${order.id}/finalize-price`, payload, { portal: 'admin' });
      setConfirmOpen(false);
      onSuccess();
    } catch (err) {
      setConfirmOpen(false);
      setError(err.message || 'Gagal memfinalisasi harga.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-sm:p-4 max-sm:max-h-[92dvh] [overflow-wrap:anywhere] max-sm:[&_input]:text-base max-sm:[&_textarea]:text-base max-w-xl max-h-[90dvh] space-y-4 break-words scroll-pb-28">
          <DialogHeader className="pr-8">
            <DialogTitle>Finalisasi harga</DialogTitle>
            <DialogDescription>
              Resi {active.nano_id} · Mitra: {active.assigned_mitra_name || active.mitra_user_name || '-'}
            </DialogDescription>
          </DialogHeader>

          {loadError ? (
            <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
              <p>{loadError}</p>
              <button type="button" className="mt-2 font-bold underline" onClick={retry}>Coba lagi</button>
            </div>
          ) : !detail ? (
            <div className="p-6 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat rincian pesanan…</span>
            </div>
          ) : detail.status !== 'AWAITING_FINAL_PRICE' ? (
            <p role="alert" className="text-sm text-amber-900">Status pesanan sudah berubah. Tutup dialog dan muat ulang pesanan.</p>
          ) : (
            <form onSubmit={handleTriggerConfirm} className="space-y-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <FinalizeOrderDetails detail={active.details.initial || active.dynamic_payload} />
                <FinalizeOrderDetails detail={active.details.actual} actual />
              </div>

              {active.mitra_adjustment_notes && (
                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700">
                  <span className="text-[10px] font-bold uppercase text-stone-500 block mb-0.5">Catatan Mitra:</span>
                  <p>{active.mitra_adjustment_notes}</p>
                </div>
              )}

              <div className="p-3.5 bg-brand-50/60 border border-brand-200 rounded-xl grid grid-cols-1 min-[400px]:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-stone-500 font-bold uppercase block">Estimasi jasa awal</span>
                  <span className="font-bold text-stone-700">
                    {isCleaning && !Number(active.initial_estimated_price) ? 'Menunggu survei' : formatRupiah(active.initial_estimated_price)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-brand-700 font-bold uppercase block">Pengajuan biaya jasa</span>
                  <span className="font-black text-brand-700 text-sm">{manualOnly ? 'Ditentukan Admin' : formatRupiah(mitraPrice)}</span>
                </div>
                {reimbursement > 0 && (
                  <div className="min-[400px]:col-span-2 pt-1 border-t border-brand-200/70 text-[11px] text-stone-700">
                    Biaya belanja sesuai struk <strong>{formatRupiah(reimbursement)}</strong>
                  </div>
                )}
              </div>

              {manualOnly ? (
                <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                  {active.dynamic_payload?.needs_helper ? 'Masukkan total biaya jasa termasuk helper sesuai kesepakatan pelanggan.' : active.requires_survey
                    ? 'Masukkan harga yang sudah dikonfirmasi berdasarkan hasil survei.'
                    : 'Masukkan biaya jasa yang sudah dikonfirmasi dengan pelanggan.'}
                </p>
              ) : <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDecision('approve_mitra')}
                  className={`p-3 rounded-xl border-2 text-left text-xs font-bold transition flex items-center gap-2 ${
                    decision === 'approve_mitra'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                      : 'border-stone-200 bg-white text-stone-600'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Setujui Harga Mitra</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDecision('override')}
                  className={`p-3 rounded-xl border-2 text-left text-xs font-bold transition flex items-center gap-2 ${
                    decision === 'override'
                      ? 'border-brand-600 bg-brand-50 text-brand-950'
                      : 'border-stone-200 bg-white text-stone-600'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>Ubah Harga Jasa</span>
                </button>
              </div>}

              {decision === 'override' && (
                <div className="space-y-3 p-3.5 bg-stone-50 border border-stone-200 rounded-xl">
                  {active.dynamic_payload?.vehicle_type === 'mobil' && (
                    <PickupCharges key={active.id} order={active} onApply={(price, reason) => {
                      setOverridePrice(String(price));
                      setOverrideReason(reason);
                    }} />
                  )}
                  <div>
                    <label htmlFor="final-service-price" className="block text-xs font-bold text-stone-700 mb-1">
                      Harga jasa (Rp)
                    </label>
                    <NumericInput
                      id="final-service-price"
                      min="1000"
                      max="100000000"
                      required
                      value={overridePrice}
                      onValueChange={setOverridePrice}
                      className="w-full text-base sm:text-sm font-bold bg-white border border-stone-300 rounded-xl p-2.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="final-price-reason" className="block text-xs font-bold text-stone-700 mb-1">
                      Alasan perubahan harga
                    </label>
                    <input
                      id="final-price-reason"
                      type="text"
                      required
                      minLength={3}
                      maxLength={500}
                      placeholder="Contoh: Pembulatan diskon pelanggan setia sesuai kesepakatan WA"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      className="w-full text-base sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="sticky bottom-0 flex flex-col gap-2 border-t border-stone-200 bg-white py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs sm:block">
                  <span className="text-stone-500 block">Total tagihan</span>
                  <span className="text-base font-black text-brand-600">{!resolvedServicePrice ? 'Belum ditentukan' : formatRupiah(totalPayable)}</span>
                </div>
                <div className="flex gap-2 [&>button]:min-h-11">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl bg-stone-100 text-xs font-bold text-stone-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !resolvedServicePrice}
                    className="flex-1 px-3 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow disabled:opacity-50"
                  >
                    Terbitkan Tagihan
                  </button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ModernConfirmDialog
        isOpen={confirmOpen}
        title="Terbitkan Tagihan Final?"
        message={`Tagihan total sebesar ${formatRupiah(totalPayable)} akan langsung dikirim ke halaman pelacakan pelanggan (${active.nano_id}).`}
        confirmLabel="Ya, Terbitkan Tagihan"
        cancelLabel="Batal"
        isLoading={submitting}
        onConfirm={executeFinalize}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
