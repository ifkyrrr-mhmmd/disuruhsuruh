import React from 'react';
import { Bike, Package, Truck } from 'lucide-react';

export default function AntarBarangFields({ details, onChange }) {
  const isMobil = details.vehicle_type === 'mobil';
  const stops = Number(details.additional_stops) || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
        <Package className="w-4 h-4 text-brand-600" />
        <h3 className="text-sm font-bold text-charcoal-900">Rincian Antar Barang</h3>
      </div>

      <div>
        <span className="block text-xs font-bold text-stone-700 mb-1.5">Jenis Armada:</span>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'motor', label: 'Motor (Kurir)', desc: '0-3 km Rp15rb, +Rp2rb/km', icon: Bike },
            { id: 'mobil', label: 'Mobil / Pickup', desc: '0-3 km Rp175rb, +Rp10rb/km', icon: Truck },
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
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Titik Singgah Tambahan:</span>
          <div className="grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={stops === count}
                onClick={() => onChange('additional_stops', count)}
                className={`py-2 rounded-lg border text-xs font-bold transition ${
                  stops === count
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {count}
              </button>
            ))}
          </div>
          <span className="text-[10px] text-stone-400 mt-1 block">
            {isMobil ? '+Rp25.000 / titik' : '+Rp5.000 / titik'}
          </span>
        </div>

        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Tingkat Urgensi:</span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'normal', label: 'Reguler' },
              { id: 'urgent', label: 'Urgent' },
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
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Kondisi Muatan:</span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'standard', label: 'Standar' },
              { id: 'heavy', label: isMobil ? 'Berat / Helper' : 'Besar / Berat' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={(details.item_condition || 'standard') === opt.id}
                onClick={() => onChange('item_condition', opt.id)}
                className={`py-2 rounded-lg border text-xs font-bold transition ${
                  (details.item_condition || 'standard') === opt.id
                    ? 'border-brand-600 bg-brand-50 text-brand-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {stops > 0 && (
        <div>
          <label htmlFor="stop-notes" className="block text-xs font-bold text-stone-700 mb-1">
            Catatan Titik Singgah Tambahan:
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
