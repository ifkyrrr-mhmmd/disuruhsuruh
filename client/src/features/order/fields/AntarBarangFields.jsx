import React from 'react';
import { Bike, Package, Truck } from 'lucide-react';

export default function AntarBarangFields({ details, onChange }) {
  const isMobil = details.vehicle_type === 'mobil';
  const selectedCondition = isMobil ? (details.needs_helper ? 'helper' : 'standard') : details.item_condition || 'standard';
  const stops = Number(details.additional_stops) || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
        <Package className="w-4 h-4 text-brand-600" />
        <h3 className="text-sm font-bold text-charcoal-900">Rincian Antar Barang</h3>
      </div>

      <div>
        <span className="block text-xs font-bold text-stone-700 mb-1.5">Pilih Kendaraan:</span>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'motor', label: 'Motor', desc: 'Mulai Rp15.000 (0-3 km)', icon: Bike },
            { id: 'mobil', label: 'Mobil', desc: 'Mulai Rp175.000 (0-3 km)', icon: Truck },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = (details.vehicle_type || 'motor') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange('vehicle_type', opt.id)}
                className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 ${
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-950 font-bold shadow-sm'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-brand-600' : 'text-stone-500'}`} />
                <div>
                  <span className="block text-xs font-bold">{opt.label}</span>
                  <span className="block text-[10px] text-stone-500 font-normal mt-0.5">{opt.desc}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Mampir Tambahan:</span>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { count: 0, label: '0' },
              { count: 1, label: '+1' },
              { count: 2, label: '+2' },
              { count: 3, label: '+3' },
            ].map((item) => (
              <button
                key={item.count}
                type="button"
                aria-pressed={stops === item.count}
                onClick={() => onChange('additional_stops', item.count)}
                className={`py-2 rounded-lg border text-xs font-bold transition ${
                  stops === item.count
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="text-[10px] text-stone-400 mt-1 block">
            {isMobil ? '+Rp25.000 per lokasi mampir' : '+Rp5.000 per lokasi mampir'}
          </span>
        </div>

        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Kecepatan Pengiriman:</span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'normal', label: 'Reguler' },
              { id: 'urgent', label: 'Prioritas' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={(details.urgency_level || 'normal') === opt.id}
                onClick={() => onChange('urgency_level', opt.id)}
                className={`py-2 rounded-lg border text-xs font-bold transition ${
                  (details.urgency_level || 'normal') === opt.id
                    ? 'border-brand-600 bg-brand-50 text-brand-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1.5">{isMobil ? 'Perlu bantuan angkat barang?' : 'Ukuran / Berat Barang:'}</span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'standard', label: isMobil ? 'Tidak perlu' : 'Standar' },
              { id: isMobil ? 'helper' : 'heavy', label: isMobil ? 'Butuh Helper' : 'Besar / Berat' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selectedCondition === opt.id}
                onClick={() => isMobil ? onChange('needs_helper', opt.id === 'helper') : onChange('item_condition', opt.id)}
                className={`py-2 rounded-lg border text-xs font-bold transition ${
                  selectedCondition === opt.id
                    ? 'border-brand-600 bg-brand-50 text-brand-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {isMobil && details.needs_helper && (
            <p className="mt-2 text-xs text-stone-600">Rp60.000 per orang untuk 1 jam pertama, lalu Rp30.000 per 30 menit.</p>
          )}
        </div>
      </div>

      {stops > 0 && (
        <div>
          <label htmlFor="stop-notes" className="block text-xs font-bold text-stone-700 mb-1">
            Alamat / Catatan Lokasi Mampir:
          </label>
          <input
            id="stop-notes"
            type="text"
            placeholder="Contoh: Mampir ambil kunci di Jl. Antasari No. 8"
            value={details.stop_notes || ''}
            onChange={(e) => onChange('stop_notes', e.target.value)}
            className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
      )}

      <div>
        <label htmlFor="item-notes" className="block text-xs font-bold text-stone-700 mb-1">
          Catatan Barang / Penerima (Opsional):
        </label>
        <input
          id="item-notes"
          type="text"
          placeholder="Contoh: Titip di pos satpam atau barang mudah pecah"
          value={details.item_notes || ''}
          onChange={(e) => onChange('item_notes', e.target.value)}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>
    </div>
  );
}
