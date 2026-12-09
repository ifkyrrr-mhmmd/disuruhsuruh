import NumericInput from '../../components/ui/NumericInput';
import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, SlidersHorizontal } from 'lucide-react';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';

const SKIP_FIELDS = new Set(['id', 'order_id', 'phase', 'service_type', 'created_at']);

const renderDetailRows = (obj) => {
  if (!obj) return <p className="text-stone-400 italic">Tidak ada data</p>;
  const entries = Object.entries(obj).filter(
    ([key, val]) => !SKIP_FIELDS.has(key) && val !== null && val !== undefined && val !== ''
  );
  if (entries.length === 0) return <p className="text-stone-400 italic">Tidak ada detail</p>;
  return entries.map(([key, val]) => (
    <p key={key} className="text-[11px] text-stone-700">
      <span className="text-stone-400 capitalize">{key.replace(/_/g, ' ')}:</span>{' '}
      <strong className="text-stone-800">{String(val)}</strong>
    </p>
  ));
};

export default function FinalizePriceDialog({ order, onClose, onSuccess }) {
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [decision, setDecision] = useState('approve_mitra');
  const [overridePrice, setOverridePrice] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!order) return;
    let cancelled = false;
    setDecision('approve_mitra');
    setOverridePrice(String(Math.round(Number(order.mitra_predicted_price || order.initial_estimated_price) || 0)));
    setOverrideReason('');
    setError(null);

    const load = async () => {
      try {
        setLoadingDetail(true);
        const res = await api.get(`/admin/orders/${order.id}`, { portal: 'admin' });
        if (!cancelled) {
          const data = res.data?.data || order;
          setDetail(data);
          setOverridePrice(String(Math.round(Number(data.mitra_predicted_price || data.initial_estimated_price) || 0)));
        }
      } catch {
        if (!cancelled) setDetail(order);
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [order]);

  if (!order) return null;

  const active = detail || order;
  const mitraPrice = Number(active.mitra_predicted_price) || Number(active.initial_estimated_price) || 0;
  const reimbursement = Number(active.items_reimbursement_amount) || 0;
  const resolvedServicePrice = decision === 'override' ? Math.round(Number(overridePrice) || 0) : mitraPrice;
  const totalPayable = resolvedServicePrice + reimbursement;

  const handleTriggerConfirm = (event) => {
    event.preventDefault();
    setError(null);
    if (decision === 'override') {
      if (resolvedServicePrice < 1000) {
        setError('Nominal harga override minimal Rp1.000.');
        return;
      }
      if (overrideReason.trim().length < 3) {
        setError('Alasan override harga wajib diisi minimal 3 karakter.');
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
        <DialogContent className="max-w-xl space-y-4">
          <DialogHeader>
            <DialogTitle>Finalisasi Harga Penyesuaian Lapangan</DialogTitle>
            <DialogDescription>
              Resi {active.nano_id} · Mitra: {active.assigned_mitra_name || active.mitra_user_name || '-'}
            </DialogDescription>
          </DialogHeader>

          {loadingDetail ? (
            <div className="p-6 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat perbandingan kondisi awal vs aktual...</span>
            </div>
          ) : (
            <form onSubmit={handleTriggerConfirm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold uppercase text-stone-500 block">Kondisi Awal Customer</span>
                  {renderDetailRows(active.details?.initial)}
                </div>
                <div className="p-3 bg-amber-50/70 border border-amber-300 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold uppercase text-amber-800 block">Kondisi Aktual Mitra</span>
                  {renderDetailRows(active.details?.actual)}
                </div>
              </div>

              {active.mitra_adjustment_notes && (
                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700">
                  <span className="text-[10px] font-bold uppercase text-stone-500 block mb-0.5">Catatan Mitra:</span>
                  <p>{active.mitra_adjustment_notes}</p>
                </div>
              )}

              <div className="p-3.5 bg-brand-50/60 border border-brand-200 rounded-xl grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-stone-500 font-bold uppercase block">Estimasi Awal</span>
                  <span className="font-bold text-stone-700">{formatRupiah(active.initial_estimated_price)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-brand-700 font-bold uppercase block">Prediksi #2 Mitra</span>
                  <span className="font-black text-brand-700 text-sm">{formatRupiah(mitraPrice)}</span>
                </div>
                {reimbursement > 0 && (
                  <div className="col-span-2 pt-1 border-t border-brand-200/70 text-[11px] text-stone-700">
                    Ditambah reimbursement struk belanja: <strong>{formatRupiah(reimbursement)}</strong>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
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
                  <span>Setujui Prediksi #2</span>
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
                  <span>Override Manual</span>
                </button>
              </div>

              {decision === 'override' && (
                <div className="space-y-3 p-3.5 bg-stone-50 border border-stone-200 rounded-xl">
                  <div>
                    <label htmlFor="final-service-price" className="block text-xs font-bold text-stone-700 mb-1">
                      Harga Jasa Final Manual (Rp):
                    </label>
                    <NumericInput
                      id="final-service-price"
                      min="1000"
                      max="100000000"
                      required
                      value={overridePrice}
                      onValueChange={setOverridePrice}
                      className="w-full text-sm font-bold bg-white border border-stone-300 rounded-xl p-2.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Alasan Koreksi Harga (Tampil ke Pelanggan):
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      placeholder="Contoh: Pembulatan diskon pelanggan setia sesuai kesepakatan WA"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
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

              <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                <div className="text-xs">
                  <span className="text-stone-500 block">Tagihan Final Terbit:</span>
                  <span className="text-base font-black text-brand-600">{formatRupiah(totalPayable)}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl bg-stone-100 text-xs font-bold text-stone-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow disabled:opacity-50"
                  >
                    Terbitkan Tagihan Final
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
