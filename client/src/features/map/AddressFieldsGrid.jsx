import React from 'react';
import { BASECAMP_SAMARINDA } from '../../utils/geo';

export default function AddressFieldsGrid({
  isCleaningService,
  isTitipBeli,
  locations,
  isGeocoding,
  onChangePickup,
  onChangeDropoff,
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label htmlFor="pickup-address" className="block text-xs font-bold text-stone-700">
            {isCleaningService
              ? 'Asal Keberangkatan Mitra (Titik A):'
              : isTitipBeli ? 'Alamat toko (opsional)' : 'Alamat Jemput / Toko (Titik A):'}
          </label>
          {isCleaningService ? (
            <span className="text-[10px] font-bold text-brand-700 bg-brand-50 border border-brand-200/80 px-2 py-0.5 rounded">
              Basecamp Terkunci
            </span>
          ) : locations.pickupDistrict ? (
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
              Kec. {locations.pickupDistrict}
            </span>
          ) : null}
        </div>
        <input
          id="pickup-address"
          type="text"
          readOnly={isCleaningService}
          disabled={isCleaningService}
          placeholder="Contoh: Jl. M. Yamin No. 10 / Mall Lembuswana"
          value={isCleaningService ? BASECAMP_SAMARINDA.address : locations.pickupAddress}
          onChange={(e) => !isCleaningService && onChangePickup(e.target.value)}
          className={`w-full text-xs sm:text-sm border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500 ${
            isCleaningService
              ? 'bg-stone-100 text-stone-600 font-medium cursor-not-allowed select-none'
              : 'bg-white'
          }`}
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label htmlFor="dropoff-address" className="block text-xs font-bold text-stone-700">
            {isCleaningService
              ? 'Alamat Lokasi Pengerjaan (Titik B):'
              : 'Alamat Tujuan Pengantaran (Titik B):'}
          </label>
          {locations.dropoffDistrict && (
            <span className="text-[10px] font-bold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
              Kec. {locations.dropoffDistrict}
            </span>
          )}
        </div>
        <input
          id="dropoff-address"
          type="text"
          placeholder="Contoh: Jl. Pramuka 5B No. 12, Kos Melati"
          value={locations.dropoffAddress}
          onChange={(e) => onChangeDropoff(e.target.value)}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {isGeocoding && (
          <span className="text-[10px] text-stone-400 mt-1 block">Mengambil nama jalan...</span>
        )}
      </div>
    </div>
  );
}
