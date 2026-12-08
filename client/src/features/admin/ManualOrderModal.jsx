import React, { useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Copy, Loader2, Send } from 'lucide-react';
import api from '../../lib/api';
import { SAMARINDA_DISTRICTS } from '../../utils/geo';
import { DEFAULT_SERVICE_DETAILS, sanitizeServiceDetails } from '../order/constants';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import ManualOrderFields from './ManualOrderFields';

const SERVICE_TABS = [
  { id: 'antar_barang', label: 'Antar Barang' },
  { id: 'titip_beli', label: 'Titip Beli' },
  { id: 'cleaning_rumah', label: 'Cleaning Rumah' },
  { id: 'cleaning_tandon', label: 'Cleaning Tandon' },
  { id: 'layanan_lainnya', label: 'Layanan Lainnya' },
];

export default function ManualOrderModal({ isOpen, onClose, onSuccess }) {
  const [serviceType, setServiceType] = useState('antar_barang');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [dropoffDistrict, setDropoffDistrict] = useState('Samarinda Kota');
  const [distanceKm, setDistanceKm] = useState(3);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [details, setDetails] = useState(DEFAULT_SERVICE_DETAILS);
  const [customNotes, setCustomNotes] = useState('');
  const [customFinalPrice, setCustomFinalPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [copied, setCopied] = useState(false);

  const resetAll = () => {
    setServiceType('antar_barang');
    setCustomerName('');
    setCustomerPhone('');
    setPickupAddress('');
    setDropoffAddress('');
    setDropoffDistrict('Samarinda Kota');
    setDistanceKm(3);
    setPaymentMethod('COD');
    setDetails(DEFAULT_SERVICE_DETAILS);
    setCustomNotes('');
    setCustomFinalPrice('');
    setError(null);
    setCreatedOrder(null);
    setCopied(false);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);

    try {
      setSubmitting(true);
      const payload = {
        service_type: serviceType,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        pickup_address: pickupAddress.trim() || null,
        dropoff_address: dropoffAddress.trim(),
        pickup_district: dropoffDistrict,
        dropoff_district: dropoffDistrict,
        distance_km: Math.max(0, Number(distanceKm) || 0),
        payment_method: paymentMethod,
        service_details: serviceType === 'layanan_lainnya' ? {} : sanitizeServiceDetails(serviceType, details),
        custom_service_notes: serviceType === 'layanan_lainnya' ? customNotes.trim() : null,
        ...(customFinalPrice !== '' ? { custom_final_price: Math.max(0, Number(customFinalPrice) || 0) } : {}),
      };

      const res = await api.post('/admin/orders/manual', payload, { portal: 'admin' });
      setCreatedOrder(res.data?.data || null);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message || 'Gagal membuat pesanan manual.');
    } finally {
      setSubmitting(false);
    }
  };

  const trackingLink = createdOrder
    ? `${window.location.origin}/track/${createdOrder.nano_id}`
    : '';

  const copyTrackingLink = () => {
    if (!trackingLink) return;
    navigator.clipboard.writeText(trackingLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={Boolean(isOpen)} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-2xl space-y-5">
        <DialogHeader>
          <DialogTitle>Input Pesanan Manual (WhatsApp / Khusus)</DialogTitle>
          <DialogDescription>
            Catat pesanan masuk via WhatsApp atau layanan khusus agar langsung masuk antrean operasional.
          </DialogDescription>
        </DialogHeader>

        {createdOrder ? (
          <div className="space-y-4 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-charcoal-900">Pesanan Manual Tercatat</h3>
              <p className="text-xs text-stone-600 mt-1">
                Resi <span className="font-mono font-bold text-brand-700">{createdOrder.nano_id}</span> siap dibagikan ke pelanggan.
              </p>
            </div>
            <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-xs">
              <span className="flex-1 truncate font-mono text-stone-700">{trackingLink}</span>
              <button
                type="button"
                onClick={copyTrackingLink}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-charcoal-900 text-white font-bold"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Disalin' : 'Salin Link'}</span>
              </button>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={resetAll}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-700"
              >
                Buat Lagi
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-xs font-bold text-white"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SERVICE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setServiceType(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    serviceType === tab.id
                      ? 'bg-brand-700 text-white border-brand-600'
                      : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="manual-order-field-1" className="block text-[11px] font-bold text-stone-600 mb-1">Nama Pelanggan:</label>
                <input id="manual-order-field-1"
                  type="text"
                  required
                  placeholder="Contoh: Ibu Rina"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
              <div>
                <label htmlFor="manual-order-field-2" className="block text-[11px] font-bold text-stone-600 mb-1">Nomor WhatsApp:</label>
                <input id="manual-order-field-2"
                  type="tel"
                  required
                  placeholder="081234567890"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="manual-order-field-3" className="block text-[11px] font-bold text-stone-600 mb-1">Alamat Jemput (Opsional):</label>
                <input id="manual-order-field-3"
                  type="text"
                  placeholder="Alamat awal / toko"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
              <div>
                <label htmlFor="manual-order-field-4" className="block text-[11px] font-bold text-stone-600 mb-1">Alamat Tujuan / Pengerjaan:</label>
                <input id="manual-order-field-4"
                  type="text"
                  required
                  placeholder="Alamat lengkap di Samarinda"
                  value={dropoffAddress}
                  onChange={(e) => setDropoffAddress(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="manual-order-field-5" className="block text-[11px] font-bold text-stone-600 mb-1">Kecamatan Tujuan:</label>
                <select id="manual-order-field-5"
                  value={dropoffDistrict}
                  onChange={(e) => setDropoffDistrict(e.target.value)}
                  className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
                >
                  {SAMARINDA_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>{dist}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="manual-order-field-6" className="block text-[11px] font-bold text-stone-600 mb-1">Perkiraan Jarak (km):</label>
                <input id="manual-order-field-6"
                  type="number"
                  min="0"
                  max="200"
                  step="0.5"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
                />
              </div>
              <div>
                <label htmlFor="manual-order-field-7" className="block text-[11px] font-bold text-stone-600 mb-1">Metode Bayar:</label>
                <select id="manual-order-field-7"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
                >
                  <option value="COD">Tunai (COD)</option>
                  <option value="QRIS_DIGITAL">QRIS Digital</option>
                </select>
              </div>
            </div>

            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl">
              <ManualOrderFields
                serviceType={serviceType}
                details={details}
                customNotes={customNotes}
                onChangeDetail={(key, val) => setDetails((prev) => ({ ...prev, [key]: val }))}
                onChangeCustomNotes={setCustomNotes}
              />
            </div>

            <div>
              <label htmlFor="manual-order-field-8" className="block text-[11px] font-bold text-stone-600 mb-1">
                Tarif Kesepakatan Manual (Rp) {serviceType === 'layanan_lainnya' ? '(Wajib)' : '(Opsional, kosongkan untuk hitung otomatis)'}:
              </label>
              <input id="manual-order-field-8"
                type="number"
                min="0"
                step="1000"
                required={serviceType === 'layanan_lainnya'}
                placeholder="Contoh: 50000"
                value={customFinalPrice}
                onChange={(e) => setCustomFinalPrice(e.target.value)}
                className="w-full text-sm font-bold bg-white border border-stone-300 rounded-xl p-2.5"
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
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-xs font-bold text-white shadow disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>{submitting ? 'Menyimpan...' : 'Simpan Pesanan'}</span>
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
