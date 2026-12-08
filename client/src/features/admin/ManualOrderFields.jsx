import React, { useId } from 'react';
import {
  HOUSE_CLEANING_LEVELS,
  SHOPPING_LOCATIONS,
  TANK_CAPACITIES,
  TANK_DIRT_LEVELS,
} from '../order/constants';

export default function ManualOrderFields({
  serviceType,
  details,
  customNotes,
  onChangeDetail,
  onChangeCustomNotes,
}) {
  const fieldId = useId();

  if (serviceType === 'layanan_lainnya') {
    return (
      <div>
        <label htmlFor="manual-custom-notes" className="block text-xs font-bold text-stone-700 mb-1">
          Deskripsi Pekerjaan Khusus (Kesepakatan WhatsApp):
        </label>
        <textarea
          id="manual-custom-notes"
          rows={3}
          required
          placeholder="Contoh: Bantu angkat lemari 2 pintu ke lantai 2, sudah deal Rp120.000 via WA"
          value={customNotes}
          onChange={(e) => onChangeCustomNotes(e.target.value)}
          className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>
    );
  }

  if (serviceType === 'antar_barang') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label htmlFor={fieldId + "-vehicle"} className="block text-[11px] font-bold text-stone-600 mb-1">Armada:</label>
          <select id={fieldId + "-vehicle"}
            value={details.vehicle_type || 'motor'}
            onChange={(e) => onChangeDetail('vehicle_type', e.target.value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          >
            <option value="motor">Motor</option>
            <option value="mobil">Mobil / Pickup</option>
          </select>
        </div>
        <div>
          <label htmlFor={fieldId + "-stops"} className="block text-[11px] font-bold text-stone-600 mb-1">Titik singgah:</label>
          <input id={fieldId + "-stops"}
            type="number"
            min="0"
            max="3"
            value={details.additional_stops ?? 0}
            onChange={(e) => onChangeDetail('additional_stops', Number(e.target.value) || 0)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          />
        </div>
        <div>
          <label htmlFor={fieldId + "-urgency"} className="block text-[11px] font-bold text-stone-600 mb-1">Prioritas:</label>
          <select id={fieldId + "-urgency"}
            value={details.urgency_level || 'normal'}
            onChange={(e) => onChangeDetail('urgency_level', e.target.value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          >
            <option value="normal">Reguler</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div>
          <label htmlFor={fieldId + "-load"} className="block text-[11px] font-bold text-stone-600 mb-1">Muatan:</label>
          <select id={fieldId + "-load"}
            value={details.item_condition || 'standard'}
            onChange={(e) => onChangeDetail('item_condition', e.target.value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          >
            <option value="standard">Standar</option>
            <option value="heavy">Berat / Helper</option>
          </select>
        </div>
      </div>
    );
  }

  if (serviceType === 'titip_beli') {
    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label htmlFor={fieldId + "-shop"} className="block text-[11px] font-bold text-stone-600 mb-1">Lokasi Belanja:</label>
            <select id={fieldId + "-shop"}
              value={details.shopping_location || 'Pasar Segiri'}
              onChange={(e) => onChangeDetail('shopping_location', e.target.value)}
              className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
            >
              {SHOPPING_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={fieldId + "-items"} className="block text-[11px] font-bold text-stone-600 mb-1">Jumlah Item:</label>
            <input id={fieldId + "-items"}
              type="number"
              min="1"
              max="100"
              value={details.item_count || 1}
              onChange={(e) => onChangeDetail('item_count', Number(e.target.value) || 1)}
              className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
            />
          </div>
          <div>
            <label htmlFor={fieldId + "-cost"} className="block text-[11px] font-bold text-stone-600 mb-1">Estimasi Belanja (Rp):</label>
            <input id={fieldId + "-cost"}
              type="number"
              min="0"
              step="5000"
              value={details.estimated_items_cost || 0}
              onChange={(e) => onChangeDetail('estimated_items_cost', Number(e.target.value) || 0)}
              className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
            />
          </div>
        </div>
        <textarea aria-label="Daftar belanja"
          rows={2}
          placeholder="Daftar belanja dari WhatsApp pelanggan..."
          value={details.shopping_list || ''}
          onChange={(e) => onChangeDetail('shopping_list', e.target.value)}
          className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
        />
      </div>
    );
  }

  if (serviceType === 'cleaning_rumah') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label htmlFor={fieldId + "-cleaning"} className="block text-[11px] font-bold text-stone-600 mb-1">Jenis pembersihan:</label>
          <select id={fieldId + "-cleaning"}
            value={details.dirt_level || 'general cleaning'}
            onChange={(e) => onChangeDetail('dirt_level', e.target.value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          >
            {HOUSE_CLEANING_LEVELS.map((lvl) => (
              <option key={lvl.id} value={lvl.id}>{lvl.label} ({lvl.rateLabel})</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={fieldId + "-workers"} className="block text-[11px] font-bold text-stone-600 mb-1">Petugas (1-3):</label>
          <input id={fieldId + "-workers"}
            type="number"
            min="1"
            max="3"
            value={details.worker_count || 1}
            onChange={(e) => onChangeDetail('worker_count', Number(e.target.value) || 1)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          />
        </div>
        <div>
          <label htmlFor={fieldId + "-hours"} className="block text-[11px] font-bold text-stone-600 mb-1">Durasi (Min. 2 Jam):</label>
          <input id={fieldId + "-hours"}
            type="number"
            min="2"
            max="12"
            value={details.duration_hours || 2}
            onChange={(e) => onChangeDetail('duration_hours', Number(e.target.value) || 2)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      <div>
        <label htmlFor={fieldId + "-capacity"} className="block text-[11px] font-bold text-stone-600 mb-1">Kapasitas Tandon:</label>
        <select id={fieldId + "-capacity"}
          value={details.tank_capacity_label || '600-1000 L'}
          onChange={(e) => onChangeDetail('tank_capacity_label', e.target.value)}
          className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
        >
          {TANK_CAPACITIES.map((cap) => (
            <option key={cap.id} value={cap.id}>{cap.label} ({cap.priceLabel})</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={fieldId + "-tanks"} className="block text-[11px] font-bold text-stone-600 mb-1">Jumlah Unit:</label>
        <input id={fieldId + "-tanks"}
          type="number"
          min="1"
          max="10"
          value={details.tank_count || 1}
          onChange={(e) => onChangeDetail('tank_count', Number(e.target.value) || 1)}
          className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
        />
      </div>
      <div>
        <label htmlFor={fieldId + "-condition"} className="block text-[11px] font-bold text-stone-600 mb-1">Kondisi Tandon:</label>
        <select id={fieldId + "-condition"}
          value={details.tank_dirt_level || 'normal'}
          onChange={(e) => onChangeDetail('tank_dirt_level', e.target.value)}
          className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
        >
          {TANK_DIRT_LEVELS.map((lvl) => (
            <option key={lvl.id} value={lvl.id}>{lvl.label}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
