import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { SHOPPING_LOCATIONS, TITIP_BELI_MAX_STORES } from '../constants';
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
  const itemCount = details.item_count || 1;
  const storeCount = Math.min(TITIP_BELI_MAX_STORES, details.store_count || 1);

  const updateItemCount = (value) => {
    const count = Math.min(100, Math.max(1, Math.trunc(Number(value) || 1)));
    onChange('item_count', count);
    if (!isMitra) onChange('shopping_items', (details.shopping_items || []).slice(0, count));
  };

  const updateItem = (index, value) => {
    const items = Array.from({ length: itemCount }, (_, slot) => details.shopping_items?.[slot] || '');
    items[index] = value;
    onChange('shopping_items', items);
  };

  return (
    <div className="space-y-4">
      {!isMitra && <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
        <ShoppingBag className="w-4 h-4 text-emerald-600" />
        <h3 className="text-sm font-bold text-charcoal-900">Rincian Titip Belanja</h3>
      </div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-1">
          <label htmlFor="shopping-location" className="block text-xs font-bold text-stone-700 mb-1">
            {isMitra ? 'Kategori toko (opsional)' : 'Lokasi belanja (opsional)'}
          </label>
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
            Jumlah barang
          </label>
          <input
            id="item-count"
            type="number"
            min="1"
            max="100"
            value={itemCount}
            onChange={(e) => updateItemCount(e.target.value)}
            className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
          />
        </div>

        <div>
          <label htmlFor="store-count" className="block text-xs font-bold text-stone-700 mb-1">
            Jumlah toko (maks. 5)
          </label>
          <select
            id="store-count"
            value={storeCount}
            onChange={(e) => onChange('store_count', Number(e.target.value))}
            className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
          >
            {Array.from({ length: TITIP_BELI_MAX_STORES }, (_, index) => (
              <option key={index + 1} value={index + 1}>{index + 1}</option>
            ))}
          </select>
        </div>
      </div>

      {isMitra ? (
        <div>
          <label htmlFor="shopping-difficulty" className="mb-1 block text-xs font-bold text-stone-700">Kesulitan belanja</label>
          <select id="shopping-difficulty" value={details.difficulty_item || 'sederhana'}
            onChange={(event) => onChange('difficulty_item', event.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-sm">
            {DIFFICULTY_OPTIONS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
      ) : <div>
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
      </div>}

      {!isMitra && <fieldset className="space-y-2">
        <legend className="text-xs font-bold text-stone-700">Daftar barang (wajib)</legend>
        {Array.from({ length: itemCount }, (_, index) => (
          <div key={index}>
            <label htmlFor={`shopping-item-${index}`} className="mb-1 block text-xs font-medium text-stone-700">Barang {index + 1}</label>
            <input
              id={`shopping-item-${index}`}
              type="text"
              aria-required="true"
              maxLength={160}
              placeholder={index === 0 ? 'Contoh: Beras 5 kg' : undefined}
              value={details.shopping_items?.[index] || ''}
              onChange={(event) => updateItem(index, event.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-base focus:outline-none focus:ring-2 focus:ring-brand-500 sm:text-sm"
            />
          </div>
        ))}
      </fieldset>}

      {!isMitra && <div>
        <label htmlFor="estimated-items-cost" className="block text-xs font-bold text-stone-700 mb-1">
          Perkiraan Harga Barang Belanjaan (Rp, Terpisah dari Ongkir):
        </label>
        <input
          id="estimated-items-cost"
          type="number"
          min="0"
          step="1"
          placeholder="50000"
          value={details.estimated_items_cost || ''}
          onChange={(e) => onChange('estimated_items_cost', Math.max(0, Number(e.target.value) || 0))}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold"
        />
        <span className="text-[10px] text-stone-500 mt-1 block">
          Nominal belanja ditagihkan sesuai struk asli saat mitra selesai belanja (tidak memotong ongkir jasa).
        </span>
      </div>}
    </div>
  );
}
