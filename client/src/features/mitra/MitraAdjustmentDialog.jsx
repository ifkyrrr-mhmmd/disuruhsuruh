import NumericInput from '../../components/ui/NumericInput';
import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Calculator, Loader2, Send } from 'lucide-react';
import api from '../../lib/api';
import { formatRupiah } from '../../lib/utils';
import { DEFAULT_SERVICE_DETAILS, isCleaningServiceType, sanitizeServiceDetails } from '../order/constants';
import ManualOrderFields from '../admin/ManualOrderFields';
import TitipBeliFields from '../order/fields/TitipBeliFields';
import MitraShoppingMap from './MitraShoppingMap';
import { reverseGeocode } from '../../services/geocoding.service';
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
  const pricingFields = useRef(null);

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

  useEffect(() => {
    if (!isOpen || !shoppingPoint || shoppingPoint.address) return;
    let cancelled = false;
    const { lat, lng } = shoppingPoint;
    reverseGeocode(lat, lng).then((address) => {
      if (cancelled) return;
      setShoppingPoint((current) => current === shoppingPoint
        ? { ...current, address: (address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`).slice(0, 300) }
        : current);
    });
    return () => { cancelled = true; };
  }, [isOpen, shoppingPoint]);

  if (!order) return null;

  const serviceType = order.service_type === 'bersih_rumah' ? 'cleaning_rumah' : order.service_type;
  const normalizedActual = sanitizeServiceDetails(serviceType, actualDetails);
  const isTitipBeli = order.service_type === 'titip_beli';
  const isCleaning = isCleaningServiceType(order.service_type);
  const requestOptions = { portal: 'mitra', ...(isTitipBeli && { timeout: 25000 }) };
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
    if (predicting || submitting) return false;
    if (!isInsideSamarindaGeofence(lat, lng).isInside) {
      setError('Pilih toko di wilayah Kota Samarinda.');
      return false;
    }
    setShoppingPoint({ lat, lng, ...(name?.trim().length >= 3 && { address: name.trim().slice(0, 300) }) });
    setError(null);
    setPrediction(null);
    setRoute(null);
    return true;
  };

  const checkShoppingPoint = () => {
    if (!pointRequired || shoppingPoint) return true;
    setError('Pilih titik toko aktual sebelum melanjutkan.');
    return false;
  };

  const handleRepredict = async () => {
    setError(null);
    const invalidInput = pricingFields.current?.querySelector('input:invalid');
    if (invalidInput) {
      invalidInput.reportValidity();
      return;
    }
    if (!checkShoppingPoint()) return;
    setPrediction(null);
    setRoute(null);
    setPredicting(true);
    try {
      const res = await api.post(
        `/mitra/orders/${order.id}/repredict`,
        requestDetails,
        requestOptions
      );
      setPrediction(res.data?.data?.prediction || null);
      setRoute(res.data?.data || null);
    } catch (err) {
      setError(err.message || 'Harga belum bisa dihitung. Coba lagi.');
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
        requestOptions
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
        <DialogContent className="max-sm:p-4 max-sm:max-h-[92dvh] [overflow-wrap:anywhere] max-sm:[&_select]:min-h-11 max-sm:[&_input]:text-base max-sm:[&_textarea]:text-base max-w-xl space-y-4">
          <DialogHeader className="pr-9">
            <DialogTitle>Penyesuaian pesanan</DialogTitle>
            <DialogDescription>
              Resi {order.nano_id}: Perbarui kondisi aktual untuk menghitung tarif sebelum dikirim ke admin.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleTriggerSubmit} className="space-y-4">
            <fieldset ref={pricingFields} disabled={predicting || submitting} className="min-w-0 space-y-4">
              {isTitipBeli && (
                <MitraShoppingMap order={order} point={shoppingPoint} route={route} required={pointRequired} onSelectPoint={chooseShoppingPoint} />
              )}
              {isTitipBeli ? (
                <TitipBeliFields details={actualDetails} onChange={updateActualDetail} isMitra />
              ) : (
                <ManualOrderFields
                  serviceType={serviceType}
                  details={actualDetails}
                  customNotes=""
                  onChangeDetail={updateActualDetail}
                  onChangeCustomNotes={() => {}}
                />
              )}
            </fieldset>

            <button
              type="button"
              onClick={handleRepredict}
              disabled={predicting || submitting}
              className="w-full py-2.5 px-4 rounded-xl border border-brand-300 bg-brand-50 hover:bg-brand-100 text-brand-900 font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {predicting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
              <span>{predicting ? 'Menghitung…' : isCleaning ? 'Hitung Harga' : 'Hitung Prediksi'}</span>
            </button>

            {prediction && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs space-y-1">
                <div className="flex justify-between text-stone-600">
                  <span>Estimasi awal</span>
                  <span className="font-semibold">
                    {isCleaning && !Number(order.initial_estimated_price) ? 'Menunggu survei' : formatRupiah(order.initial_estimated_price)}
                  </span>
                </div>
                {isTitipBeli && route && (
                  <p className="text-stone-700">
                    {route.route_is_estimate ? 'Perkiraan jarak (rute jalan belum tersedia)' : 'Jarak yang dipakai'}: {route.distance_km} km
                  </p>
                )}
                <div className="flex justify-between text-emerald-900 font-extrabold text-sm">
                  <span>Estimasi baru</span>
                  <span className="text-right">
                    {prediction.requires_survey ? 'Menunggu harga dari admin' : formatRupiah(prediction.recommended_price)}
                  </span>
                </div>
                {isCleaning && prediction.layer1_breakdown?.transport_fee != null && (
                  <p>Transport {prediction.layer1_breakdown.transport_worker_count} petugas: {formatRupiah(prediction.layer1_breakdown.transport_fee)}</p>
                )}
                {isCleaning && prediction.maximum_price != null && (
                  <p>Hasil hitung awal memakai tambahan minimum. Sesuai kondisi, total bisa sampai {formatRupiah(prediction.maximum_price)}.</p>
                )}
              </div>
            )}

            {order.service_type === 'titip_beli' && (
              <div>
                <label htmlFor="mitra-reimbursement" className="block text-xs font-bold text-stone-700 mb-1">
                  Total struk belanja (Rp)
                </label>
                <NumericInput
                  id="mitra-reimbursement"
                  min="0"
                  max="20000000"
                  value={reimbursement}
                  onValueChange={setReimbursement}
                  className="w-full text-sm font-bold bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
            )}

            <div>
              <label htmlFor="mitra-adj-notes" className="block text-xs font-bold text-stone-700 mb-1">
                Catatan penyesuaian (wajib)
              </label>
              <textarea
                id="mitra-adj-notes"
                rows={3}
                required
                placeholder={isTitipBeli ? "Contoh: Barang tersedia di toko lain." : "Jelaskan perubahan di lapangan."}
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

            <div className="flex flex-wrap justify-end gap-2 pt-2 [&>button]:min-h-11 max-sm:[&>button]:flex-auto max-sm:[&>button]:justify-center">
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
