import React, { useEffect, useState } from 'react';
import { AlertCircle, Calculator, Loader2, Send } from 'lucide-react';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';
import { DEFAULT_SERVICE_DETAILS, sanitizeServiceDetails } from '../order/constants';
import ManualOrderFields from '../admin/ManualOrderFields';
import TitipBeliFields from '../order/fields/TitipBeliFields';
import MapSearchBox from '../map/MapSearchBox';
import { isInsideSamarindaGeofence } from '../../utils/geo';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import ModernConfirmDialog from '../../components/ui/ModernConfirmDialog';

export default function MitraAdjustmentDialog({ order, isOpen, onClose, onSuccess }) {
  const [actualDetails, setActualDetails] = useState(DEFAULT_SERVICE_DETAILS);
  const [reimbursement, setReimbursement] = useState(0);
  const [notes, setNotes] = useState('');
  const [prediction, setPrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState(null);
  const [shoppingPoint, setShoppingPoint] = useState(null);
  const [route, setRoute] = useState(null);

  useEffect(() => {
    if (!order || !isOpen) return;
    const base = order.dynamic_payload || {};
    setActualDetails({
      ...DEFAULT_SERVICE_DETAILS,
      ...base,
      tank_dirt_level: base.dirt_level || DEFAULT_SERVICE_DETAILS.tank_dirt_level,
    });
    setReimbursement(Number(order.items_reimbursement_amount) || 0);
    setNotes('');
    setPrediction(null);
    setShoppingPoint(null);
    setRoute(null);
    setError(null);
  }, [order, isOpen]);

  if (!order) return null;

  const normalizedActual = sanitizeServiceDetails(order.service_type, actualDetails);
  const isTitipBeli = order.service_type === 'titip_beli';
  const pointRequired = isTitipBeli && (order.pickup_lat == null || order.pickup_lng == null
    || normalizedActual.shopping_location !== (order.dynamic_payload?.shopping_location || null));
  const requestDetails = {
    actual_details: normalizedActual,
    ...(shoppingPoint && { shopping_point: shoppingPoint }),
  };

  const updateActualDetail = (key, value) => {
    setActualDetails((prev) => ({ ...prev, [key]: value }));
    setPrediction(null);
    setRoute(null);
  };

  const chooseShoppingPoint = (lat, lng, name) => {
    if (!isInsideSamarindaGeofence(lat, lng).isInside) {
      setError('Pilih toko di wilayah Kota Samarinda.');
      return;
    }
    setShoppingPoint({ lat, lng, ...(name?.trim().length >= 3 && { address: name.trim().slice(0, 300) }) });
    setError(null);
    setPrediction(null);
    setRoute(null);
  };

  const checkShoppingPoint = () => {
    if (!pointRequired || shoppingPoint) return true;
    setError('Pilih titik toko aktual sebelum melanjutkan.');
    return false;
  };

  const handleRepredict = async () => {
    setError(null);
    if (!checkShoppingPoint()) return;
    setPredicting(true);
    try {
      const res = await api.post(
        `/mitra/orders/${order.id}/repredict`,
        requestDetails,
        { portal: 'mitra' }
      );
      setPrediction(res.data?.data?.prediction || null);
      setRoute(res.data?.data || null);
    } catch (err) {
      setError(err.message || 'Gagal menghitung prediksi ulang.');
    } finally {
      setPredicting(false);
    }
  };

  const handleSubmitConfirmed = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await api.post(
        `/mitra/orders/${order.id}/submit-adjustment`,
        {
          expected_status: 'IN_PROGRESS',
          ...requestDetails,
          items_reimbursement_amount: order.service_type === 'titip_beli' ? Math.max(0, Number(reimbursement) || 0) : 0,
          mitra_adjustment_notes: notes.trim(),
        },
        { portal: 'mitra' }
      );
      setConfirmOpen(false);
      onSuccess();
    } catch (err) {
      setConfirmOpen(false);
      setError(err.message || 'Gagal mengirim pengajuan penyesuaian.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTriggerSubmit = (event) => {
    event.preventDefault();
    setError(null);
    if (!checkShoppingPoint()) return;
    if (notes.trim().length < 3) {
      setError('Catatan kondisi aktual lapangan wajib diisi minimal 3 karakter.');
      return;
    }
    setConfirmOpen(true);
  };

  return (
    <>
      <Dialog open={Boolean(isOpen)} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-xl space-y-4">
          <DialogHeader>
            <DialogTitle>Ajukan Penyesuaian Lapangan (Prediksi #2)</DialogTitle>
            <DialogDescription>
              Resi {order.nano_id}: ubah parameter sesuai kondisi aktual agar sistem menghitung ulang tarif untuk persetujuan Admin.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleTriggerSubmit} className="space-y-4">
            <fieldset disabled={predicting || submitting} className="min-w-0 space-y-4">
            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
                Parameter Kondisi Aktual
              </span>
              {isTitipBeli ? (
                <TitipBeliFields details={actualDetails} onChange={updateActualDetail} isMitra />
              ) : <ManualOrderFields
                serviceType={order.service_type}
                details={actualDetails}
                customNotes=""
                onChangeDetail={updateActualDetail}
                onChangeCustomNotes={() => {}}
              />}
            </div>

            {isTitipBeli && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-stone-700">
                  {pointRequired ? 'Titik toko aktual wajib dipilih' : 'Ubah titik toko jika berbeda dari titik awal'}
                </p>
                <MapSearchBox searchPlaceholder="Cari titik toko aktual" onSelectLocation={chooseShoppingPoint} />
                {shoppingPoint && (
                  <p className="text-xs text-stone-700" role="status">
                    Titik dipilih: {shoppingPoint.address || 'Toko di Samarinda'}
                  </p>
                )}
              </div>
            )}
            </fieldset>

            <button
              type="button"
              onClick={handleRepredict}
              disabled={predicting}
              className="w-full py-2.5 px-4 rounded-xl border border-brand-300 bg-brand-50 hover:bg-brand-100 text-brand-900 font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {predicting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
              <span>{predicting ? 'Menghitung Prediksi #2...' : 'Hitung Prediksi Tarif Baru (#2)'}</span>
            </button>

            {prediction && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs space-y-1">
                <div className="flex justify-between text-stone-600">
                  <span>Estimasi Awal:</span>
                  <span className="font-semibold">{formatRupiah(order.initial_estimated_price)}</span>
                </div>
                {isTitipBeli && route && (
                  <p className="text-stone-700">
                    {route.route_is_estimate ? 'Perkiraan jarak (rute jalan belum tersedia)' : 'Jarak yang dipakai'}: {route.distance_km} km
                  </p>
                )}
                <div className="flex justify-between text-emerald-900 font-extrabold text-sm">
                  <span>Rekomendasi Prediksi #2:</span>
                  <span>{formatRupiah(prediction.recommended_price)}</span>
                </div>
                {Number(prediction.layer2_delta_rp) > 0 && (
                  <p className="text-[11px] text-emerald-800">
                    Termasuk penyesuaian dinamis AI +{formatRupiah(prediction.layer2_delta_rp)}.
                  </p>
                )}
              </div>
            )}

            {order.service_type === 'titip_beli' && (
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Total Struk Talangan Belanja (Rp):
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={reimbursement}
                  onChange={(e) => setReimbursement(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full text-sm font-bold bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
            )}

            <div>
              <label htmlFor="mitra-adj-notes" className="block text-xs font-bold text-stone-700 mb-1">
                Catatan Kondisi Aktual Lapangan (Wajib):
              </label>
              <textarea
                id="mitra-adj-notes"
                rows={3}
                required
                placeholder="Contoh: Kerak dapur dan kamar mandi tebal, pengerjaan butuh 2 petugas selama 3 jam."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || predicting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-xs font-bold text-white shadow disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim ke Admin</span>
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ModernConfirmDialog
        isOpen={confirmOpen}
        title="Kirim Penyesuaian ke Admin?"
        message="Pesanan akan masuk antrean Finalisasi Harga Admin sebelum tagihan diterbitkan ke pelanggan."
        confirmLabel="Ya, Kirim Pengajuan"
        cancelLabel="Periksa Lagi"
        isLoading={submitting}
        onConfirm={handleSubmitConfirmed}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
