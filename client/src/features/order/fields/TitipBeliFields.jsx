import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { SHOPPING_LOCATIONS } from '../constants';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/Select';

const DIFFICULTY_OPTIONS = [
  { id: 'sederhana', label: 'Sederhana', desc: '1 toko, item umum' },
  { id: 'sedang/banyak', label: 'Sedang / Banyak', desc: 'Banyak item, perlu cari' },
  { id: 'sulit/khusus', label: 'Sulit / Khusus', desc: 'Antre atau item khusus' },
];

export default function TitipBeliFields({ details, onChange, isMitra = false }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
        <ShoppingBag className="w-4 h-4 text-emerald-600" />
        <h3 className="text-sm font-bold text-charcoal-900">Rincian Titip Belanja</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-1">
          <label htmlFor="shopping-location" className="block text-xs font-bold text-stone-700 mb-1">Lokasi belanja (opsional)</label>
          <Select
            value={details.shopping_location || 'unspecified'}
            onValueChange={(value) => onChange('shopping_location', value === 'unspecified' ? null : value)}
          >
            <SelectTrigger id="shopping-location">
              <SelectValue placeholder="Pilih tempat belanja" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unspecified">Belum ditentukan</SelectItem>
              {SHOPPING_LOCATIONS.map((loc) => (
                <SelectItem key={loc} value={loc}>
                  {loc}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label htmlFor="item-count" className="block text-xs font-bold text-stone-700 mb-1">
            Perkiraan Jumlah Item:
          </label>
          <input
            id="item-count"
            type="number"
            min="1"
            max="100"
            value={details.item_count || 1}
            onChange={(e) => onChange('item_count', Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
            className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
          />
        </div>

        <div>
          <label htmlFor="store-count" className="block text-xs font-bold text-stone-700 mb-1">
            Jumlah Toko / Lapak:
          </label>
          <input
            id="store-count"
            type="number"
            min="1"
            max="20"
            value={details.store_count || 1}
            onChange={(e) => onChange('store_count', Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
            className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
          />
        </div>
      </div>

      <div>
        <span className="block text-xs font-bold text-stone-700 mb-1.5">Tingkat Kompleksitas Belanja:</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {DIFFICULTY_OPTIONS.map((opt) => {
            const active = (details.difficulty_item || 'sederhana') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange('difficulty_item', opt.id)}
                className={`p-2.5 rounded-xl border text-left transition ${
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-950 font-bold shadow-sm'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className="block text-xs font-bold">{opt.label}</span>
                <span className="block text-[10px] text-stone-500 font-normal mt-0.5">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="shopping-list" className="block text-xs font-bold text-stone-700 mb-1">
          {isMitra ? 'Daftar barang belanja' : 'Daftar Barang Belanja (Wajib Diisi):'}
        </label>
        <textarea
          id="shopping-list"
          rows={3}
          required={!isMitra}
          placeholder="Contoh:&#10;- Telur ayam 1 piring&#10;- Minyak goreng 2L&#10;- Sayur bayam 2 ikat"
          value={details.shopping_list || ''}
          onChange={(e) => onChange('shopping_list', e.target.value)}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <div>
        <label htmlFor="estimated-items-cost" className="block text-xs font-bold text-stone-700 mb-1">
          Perkiraan Harga Barang Belanjaan (Rp, Terpisah dari Ongkir):
        </label>
        <input
          id="estimated-items-cost"
          type="number"
          min="0"
          step="5000"
          placeholder="50000"
          value={details.estimated_items_cost || ''}
          onChange={(e) => onChange('estimated_items_cost', Math.max(0, Number(e.target.value) || 0))}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
        />
        <span className="text-[10px] text-stone-500 mt-1 block">
          Nominal belanja ditagihkan sesuai struk asli saat mitra selesai belanja (tidak memotong ongkir jasa).
        </span>
      </div>
    </div>
  );
}
