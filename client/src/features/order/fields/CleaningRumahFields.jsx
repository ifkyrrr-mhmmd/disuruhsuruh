import React from 'react';
import { Sparkles } from 'lucide-react';
import { HOUSE_CLEANING_LEVELS } from '../constants';

const PROPERTY_OPTIONS = [
  { id: 'kos', label: 'Kos' },
  { id: 'rumah', label: 'Rumah' },
  { id: 'kantor', label: 'Kantor / Ruko' },
];

const GENDER_OPTIONS = [
  { id: 'bebas', label: 'Bebas (Tercepat)' },
  { id: 'wanita', label: 'Mitra Wanita' },
  { id: 'pria', label: 'Mitra Pria' },
];

export default function CleaningRumahFields({ details, onChange }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-200">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand-600" />
          <h3 className="text-sm font-bold text-charcoal-900">Rincian Cleaning Rumah & Kos</h3>
        </div>
        <span className="text-[11px] font-bold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
          Minimal 2 jam per petugas
        </span>
      </div>

      <p className="text-xs leading-relaxed text-stone-600">
        Tarif dihitung per petugas per jam. Biaya transport dihitung per petugas sesuai jarak dari basecamp ke lokasi Anda.
      </p>

      <div>
        <span className="block text-xs font-bold text-stone-700 mb-1.5">Pilih Paket Kebersihan:</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {HOUSE_CLEANING_LEVELS.map((lvl) => {
            const active = (details.dirt_level || 'general cleaning') === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange('dirt_level', lvl.id)}
                className={`p-3 rounded-xl border text-left transition ${
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-950 font-bold shadow-sm'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <div className="flex flex-wrap justify-between items-center gap-1 mb-1">
                  <span className="text-xs font-bold">{lvl.label}</span>
                  <span className="text-[10px] font-extrabold text-brand-700 bg-white px-1.5 py-0.5 rounded border border-brand-200">
                    {lvl.rateLabel}
                  </span>
                </div>
                <span className="block text-[11px] text-stone-500 font-normal leading-relaxed">{lvl.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Jumlah Petugas:</span>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={(Number(details.worker_count) || 1) === count}
                onClick={() => onChange('worker_count', count)}
                className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                  (Number(details.worker_count) || 1) === count
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {count} Orang
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Durasi per petugas</span>
          <div className="grid grid-cols-4 gap-1.5">
            {[2, 3, 4, 5].map((hours) => (
              <button
                key={hours}
                type="button"
                aria-pressed={(Number(details.duration_hours) || 2) === hours}
                onClick={() => onChange('duration_hours', hours)}
                className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                  (Number(details.duration_hours) || 2) === hours
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {hours} Jam
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Tipe Properti:</span>
          <div className="grid grid-cols-3 gap-1.5">
            {PROPERTY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={(details.property_type || 'kos') === opt.id}
                onClick={() => onChange('property_type', opt.id)}
                className={`py-2 rounded-lg border text-xs font-bold transition ${
                  (details.property_type || 'kos') === opt.id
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
          <span className="block text-xs font-bold text-stone-700 mb-1.5">Preferensi Gender Mitra:</span>
          <div className="grid grid-cols-3 gap-1.5">
            {GENDER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={(details.cleaner_gender_preference || 'bebas') === opt.id}
                onClick={() => onChange('cleaner_gender_preference', opt.id)}
                className={`py-2 rounded-lg border text-xs font-bold transition ${
                  (details.cleaner_gender_preference || 'bebas') === opt.id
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

      <div>
        <label htmlFor="cleaning-notes" className="block text-xs font-bold text-stone-700 mb-1">
          Alat khusus atau area yang perlu dibersihkan (opsional)
        </label>
        <input
          id="cleaning-notes"
          maxLength={500}
          type="text"
          placeholder="Contoh: Mohon bawa tangga untuk membersihkan loteng"
          value={details.cleaning_notes || ''}
          onChange={(e) => onChange('cleaning_notes', e.target.value)}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <p className="mt-1 text-xs text-stone-600">Petugas membawa alat dan bahan standar. Tulis kebutuhan khusus agar tim bisa menyiapkannya.</p>
      </div>
    </div>
  );
}
