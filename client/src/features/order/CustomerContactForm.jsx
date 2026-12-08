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

    const name = customerInfo.customer_name.trim();
    const phone = customerInfo.customer_phone.trim();

    if (name.length < 2) {
      setErrorMessage('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!PHONE_REGEX.test(phone)) {
      setErrorMessage('Masukkan nomor WhatsApp dengan awalan 08 atau +628.');
      event.currentTarget.elements.namedItem('customer_phone')?.focus();
      return;
    }
    if (serviceType === 'titip_beli' && (!sanitizedDetails.shopping_list || sanitizedDetails.shopping_list === '-')) {
      setErrorMessage('Isi daftar barang yang ingin dibeli.');
      document.getElementById('shopping-list')?.focus();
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
        service_details: sanitizedDetails,
      };

      const res = await api.post('/orders', payload);
      const nanoId = res.data?.data?.nano_id;
      if (nanoId) {
        navigate(`/track/${nanoId}`);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Gagal mengirim pesanan. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedMethod = customerInfo.preferred_payment_method || 'COD';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-charcoal-900 pb-2 border-b border-stone-200">
          Kontak pemesan
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="customer-name" className="block text-xs font-bold text-stone-700 mb-1">
              Nama Lengkap:
            </label>
            <input
              id="customer-name"
              name="customer_name" autoComplete="name" minLength={2}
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
              name="customer_phone" autoComplete="tel" aria-describedby="customer-phone-help"
              type="tel"
              placeholder="081234567890"
              value={customerInfo.customer_phone}
              onChange={(e) => setCustomerInfo((prev) => ({ ...prev, customer_phone: e.target.value }))}
              className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              required
            />
            <span id="customer-phone-help" className="text-xs text-stone-600 mt-1 block">
              Admin & mitra menghubungi status pesanan via WhatsApp ini.
            </span>
          </div>
        </div>
      </div>

      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="pb-2 border-b border-stone-200">
          <h3 className="text-sm font-bold text-charcoal-900">Metode bayar</h3>
          <p className="text-[11px] text-stone-600 mt-0.5">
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
              <span className="text-[11px] text-stone-600 block mt-0.5">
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
            <QrCode className="w-5 h-5 text-brand-700 shrink-0 mt-0.5" />
            <div>
              <span className="text-xs font-bold text-charcoal-900 block">QRIS Digital</span>
              <span className="text-[11px] text-stone-600 block mt-0.5">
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

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <button
          type="button"
          onClick={() => setStep(2)}
          className="text-xs sm:text-sm font-semibold text-stone-600 hover:text-charcoal-900 bg-stone-100 hover:bg-stone-200 px-5 py-3 rounded-xl transition"
        >
          &larr; Ubah Lokasi
        </button>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 text-white font-bold text-xs sm:text-sm px-7 py-3.5 rounded-xl shadow-md transition active:scale-95 disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Mengirim Pesanan...</span>
            </>
          ) : (
            <>
              <span>Konfirmasi & Buat Pesanan</span>
              <Send className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
