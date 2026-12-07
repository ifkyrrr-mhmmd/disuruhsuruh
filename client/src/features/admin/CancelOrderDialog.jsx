import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import api from '../../lib/api';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';

export default function CancelOrderDialog({ order, onClose, onSuccess }) {
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!order) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    setError(null);
    if (reason.trim().length < 3) {
      setError('Alasan pembatalan wajib diisi minimal 3 karakter.');
      return;
    }
    setConfirmOpen(true);
  };

  const executeCancel = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await api.patch(
        `/admin/orders/${order.id}/cancel`,
        { expected_status: order.status, reason: reason.trim() },
        { portal: 'admin' }
      );
      setConfirmOpen(false);
      setReason('');
      onSuccess();
    } catch (err) {
      setConfirmOpen(false);
      setError(err.message || 'Gagal membatalkan pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md space-y-4">
          <DialogHeader>
            <DialogTitle>Batalkan Pesanan ({order.nano_id})</DialogTitle>
            <DialogDescription>
              Tindakan ini akan membatalkan pesanan pelanggan {order.customer_name}. Masukkan alasan yang jelas.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3">
            <textarea
              rows={3}
              required
              minLength={3}
              placeholder="Contoh: Pelanggan tidak dapat dihubungi selama 30 menit atau lokasi di luar jangkauan."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
            />

            {error && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-stone-100 text-xs font-bold text-stone-700"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Batalkan Pesanan
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ModernConfirmDialog
        isOpen={confirmOpen}
        title="Yakin Membatalkan Pesanan Ini?"
        message={`Pesanan ${order.nano_id} akan berstatus CANCELLED_BY_ADMIN dan tidak dapat dibuka kembali.`}
        confirmLabel="Ya, Batalkan"
        cancelLabel="Tidak"
        variant="danger"
        isLoading={submitting}
        onConfirm={executeCancel}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
