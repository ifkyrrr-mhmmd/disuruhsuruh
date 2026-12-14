import NumericInput from '../../../components/ui/NumericInput';
import React from 'react';
import { Droplets } from 'lucide-react';
import { TANK_CAPACITIES, TANK_DIRT_LEVELS } from '../constants';

const TANK_POSITIONS = [
  { id: 'bawah', label: 'Bawah / Halaman' },
  { id: 'atap', label: 'Atap / Dak' },
  { id: 'menara', label: 'Menara / Tower' },
];

export default function CleaningTandonFields({ details, onChange }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between pb-2 border-b border-stone-200">
        <div className="flex items-center gap-2">
          <Droplets className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-charcoal-900">Rincian Cleaning Tandon / Toren</h3>
        </div>
        <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
          Tarif per tandon
        </span>
      </div>

      <div>
        <span className="block text-xs font-bold text-stone-700 mb-1.5">Kapasitas per tandon (liter)</span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {TANK_CAPACITIES.map((cap) => {
            const active = (details.tank_capacity_label || '600-1000 L') === cap.id;
            return (
              <button
                key={cap.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange('tank_capacity_label', cap.id)}
                className={`p-2.5 rounded-xl border text-left transition ${
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-950 font-bold shadow-sm'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className="block text-xs font-bold">{cap.label}</span>
                <span className="block text-[10px] text-brand-700 font-semibold mt-0.5">{cap.priceLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-stone-600">
        Biaya transport untuk dua petugas dihitung sesuai jarak dari basecamp. Untuk kapasitas di atas 3.000 liter atau kondisi ekstrem, Admin akan mengonfirmasi harga setelah survei.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="tank-count" className="block text-xs font-bold text-stone-700 mb-1">
            Jumlah Unit Tandon:
          </label>
          <NumericInput
            id="tank-count"
            form="customer-order-form"
            required
            min="1"
            max="10"
            value={details.tank_count ?? 1}
            onValueChange={(value) => onChange('tank_count', value)}
            className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
          />
        </div>

        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1">Posisi Tandon:</span>
          <div className="grid grid-cols-3 gap-1.5">
            {TANK_POSITIONS.map((pos) => (
              <button
                key={pos.id}
                type="button"
                aria-pressed={(details.tank_position || 'bawah') === pos.id}
                onClick={() => onChange('tank_position', pos.id)}
                className={`py-2.5 px-1 rounded-xl border text-[11px] font-bold transition ${
                  (details.tank_position || 'bawah') === pos.id
                    ? 'border-brand-600 bg-brand-50 text-brand-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <span className="block text-xs font-bold text-stone-700 mb-1.5">Kondisi Kotoran Tandon:</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {TANK_DIRT_LEVELS.map((lvl) => {
            const active = (details.tank_dirt_level || 'normal') === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange('tank_dirt_level', lvl.id)}
                className={`p-2.5 rounded-xl border text-left transition ${
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-950 font-bold shadow-sm'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <div className="flex flex-wrap justify-between items-center gap-1">
                  <span className="text-xs font-bold">{lvl.label}</span>
                  <span className="text-[10px] font-bold text-brand-700">{lvl.extra}</span>
                </div>
                <span className="block text-[10px] text-stone-500 font-normal mt-0.5">{lvl.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="tank-notes" className="block text-xs font-bold text-stone-700 mb-1">
          Akses ke tandon dan alat khusus yang diperlukan (opsional)
        </label>
        <input
          id="tank-notes"
          maxLength={500}
          type="text"
          placeholder="Contoh: Tangga tersedia, posisi tandon di dak lantai 2"
          value={details.cleaning_notes || ''}
          onChange={(e) => onChange('cleaning_notes', e.target.value)}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>
    </div>
  );
}
