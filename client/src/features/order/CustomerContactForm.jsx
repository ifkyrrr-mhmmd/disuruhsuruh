import { validatePersonName } from '../../lib/personName';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Banknote, Loader2, QrCode, Send } from 'lucide-react';
import { useOrder } from './OrderContext';
import { isCleaningServiceType } from './constants';
import api from '../../lib/api';

const PHONE_REGEX = /^(\+62|62|0)8[1-9][0-9]{7,11}$/;

export default function CustomerContactForm() {
  const {
    serviceType,
    locations,
    serviceDetails,
    sanitizedDetails,
    customerInfo,
    setCustomerInfo,
    setStep,
  } = useOrder();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage(null);

    const { name, error: nameError } = validatePersonName(customerInfo.customer_name);
    if (nameError) {
      setErrorMessage(nameError);
      return;
    }
    const phone = customerInfo.customer_phone.trim();

    if (!PHONE_REGEX.test(phone)) {
      setErrorMessage('Nomor WhatsApp tidak valid (gunakan awalan 08 atau +628).');
      return;
    }
    const isTitipBeli = serviceType === 'titip_beli';
    const shoppingItems = isTitipBeli
      ? Array.from({ length: sanitizedDetails.item_count }, (_, index) => (serviceDetails.shopping_items[index] ?? '').trim())
      : [];
    const emptyItem = shoppingItems.findIndex((item) => !item || item === '-');
    if (emptyItem !== -1) {
      setErrorMessage(`Isi Barang ${emptyItem + 1} sebelum mengajukan pesanan.`);
      document.getElementById(`shopping-item-${emptyItem}`)?.focus();
      return;
    }
    if (isTitipBeli && shoppingItems.join('\n').length > 2000) {
      setErrorMessage('Daftar belanja maksimal 2.000 karakter. Ringkas nama atau keterangan barang.');
      return;
    }
    if (!locations.dropoffCoords || locations.dropoffAddress.trim().length < 3) {
      setErrorMessage('Silakan tentukan titik lokasi tujuan di peta terlebih dahulu.');
      return;
    }

    try {
      setIsSubmitting(true);
      const isCleaning = isCleaningServiceType(serviceType);
      const payload = {
        service_type: serviceType,
        customer_name: name,
        customer_phone: phone,
        pickup_address: isCleaning ? null : locations.pickupAddress || null,
        dropoff_address: locations.dropoffAddress.trim(),
        pickup_lat: isCleaning ? null : locations.pickupCoords?.lat ?? null,
        pickup_lng: isCleaning ? null : locations.pickupCoords?.lng ?? null,
        dropoff_lat: locations.dropoffCoords.lat,
        dropoff_lng: locations.dropoffCoords.lng,
        preferred_payment_method: customerInfo.preferred_payment_method || 'COD',
        service_details: isTitipBeli
          ? { ...sanitizedDetails, shopping_location: sanitizedDetails.shopping_location ?? undefined }
          : sanitizedDetails,
        ...(isTitipBeli && { shopping_items: shoppingItems }),
      };

      const res = await api.post('/orders', payload);
      const nanoId = res.data?.data?.nano_id;
      if (nanoId) {
        navigate(`/track/${nanoId}`);
      }
    } catch (err) {
      const invalidField = err.errors?.[0]?.field;
      const shoppingError = {
        'service_details.shopping_location': 'Pilih lokasi dari daftar atau pilih Belum ditentukan.',
        'service_details.store_count': 'Jumlah toko harus antara 1 dan 5.',
      }[invalidField];
      setErrorMessage((isTitipBeli && shoppingError) || err.message || 'Gagal mengirim pesanan. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedMethod = customerInfo.preferred_payment_method || 'COD';

  return (
    <form id="customer-order-form" onSubmit={handleSubmit} className="space-y-5">
      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-charcoal-900 pb-2 border-b border-stone-200">
          Data Pemesan (Tanpa Perlu Buat Akun)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="customer-name" className="block text-xs font-bold text-stone-700 mb-1">
              Nama Lengkap:
            </label>
            <input
              id="customer-name"
              type="text"
              placeholder="Contoh: Budi Santoso"
              value={customerInfo.customer_name}
              onChange={(e) => setCustomerInfo((prev) => ({ ...prev, customer_name: e.target.value }))}
              className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
              required
            />
          </div>

          <div>
            <label htmlFor="customer-phone" className="block text-xs font-bold text-stone-700 mb-1">
              Nomor WhatsApp Aktif:
            </label>
            <input
              id="customer-phone"
              type="tel"
              placeholder="081234567890"
              value={customerInfo.customer_phone}
              onChange={(e) => setCustomerInfo((prev) => ({ ...prev, customer_phone: e.target.value }))}
              className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              required
            />
            <span className="text-[10px] text-stone-400 mt-1 block">
              Admin & mitra menghubungi status pesanan via WhatsApp ini.
            </span>
          </div>
        </div>
      </div>

      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="pb-2 border-b border-stone-200">
          <h3 className="text-sm font-bold text-charcoal-900">Preferensi Pembayaran (Bayar Setelah Selesai)</h3>
          <p className="text-[11px] text-stone-500 mt-0.5">
            Pembayaran dilakukan setelah layanan selesai. Metode tetap dapat ditukar di halaman pelacakan.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={selectedMethod === 'COD'}
            onClick={() => setCustomerInfo((prev) => ({ ...prev, preferred_payment_method: 'COD' }))}
            className={`w-full text-left p-3.5 rounded-xl border-2 flex items-start gap-3 transition ${
              selectedMethod === 'COD'
                ? 'border-brand-600 bg-brand-50/70 shadow-sm'
                : 'border-stone-200 bg-white hover:bg-stone-50'
            }`}
          >
            <Banknote className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="text-xs font-bold text-charcoal-900 block">Tunai / COD</span>
              <span className="text-[11px] text-stone-500 block mt-0.5">
                Bayar langsung ke mitra setelah pengerjaan tuntas.
              </span>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={selectedMethod === 'QRIS_DIGITAL'}
            onClick={() => setCustomerInfo((prev) => ({ ...prev, preferred_payment_method: 'QRIS_DIGITAL' }))}
            className={`w-full text-left p-3.5 rounded-xl border-2 flex items-start gap-3 transition ${
              selectedMethod === 'QRIS_DIGITAL'
                ? 'border-brand-600 bg-brand-50/70 shadow-sm'
                : 'border-stone-200 bg-white hover:bg-stone-50'
            }`}
          >
            <QrCode className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
            <div>
              <span className="text-xs font-bold text-charcoal-900 block">QRIS Digital</span>
              <span className="text-[11px] text-stone-500 block mt-0.5">
                Scan QRIS otomatis saat tagihan final diterbitkan.
              </span>
            </div>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-800" role="alert">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => setStep(2)}
          className="text-xs sm:text-sm font-semibold text-stone-600 hover:text-charcoal-900 bg-stone-100 hover:bg-stone-200 px-3 min-h-11 rounded-xl transition"
        >
          &larr; Kembali
        </button>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm px-4 min-h-11 rounded-xl shadow-md transition active:scale-95 disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Mengirim…</span>
            </>
          ) : (
            <>
              <span>Buat pesanan</span>
              <Send className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
