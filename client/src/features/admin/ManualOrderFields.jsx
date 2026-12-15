import NumericInput from '../../components/ui/NumericInput';
import React from 'react';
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
  assigned = false,
}) {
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
          <label className="block text-[11px] font-bold text-stone-600 mb-1">Armada:</label>
          <select
            disabled={assigned}
            value={details.vehicle_type || 'motor'}
            onChange={(e) => onChangeDetail('vehicle_type', e.target.value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          >
            <option value="motor">Motor</option>
            <option value="mobil">Mobil / Pickup</option>
          </select>
        </div>
        <div>
          <label htmlFor="manual-stops" className="block text-[11px] font-bold text-stone-600 mb-1">Stop Tambahan:</label>
          <NumericInput
            id="manual-stops"
            min="0"
            max="3"
            value={details.additional_stops ?? 0}
            onValueChange={(value) => onChangeDetail('additional_stops', value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-stone-600 mb-1">Urgensi:</label>
          <select
            value={details.urgency_level || 'normal'}
            onChange={(e) => onChangeDetail('urgency_level', e.target.value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          >
            <option value="normal">Reguler</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        {details.vehicle_type === 'mobil' ? (
          <label className="text-xs font-bold">Bantuan angkat
            <select disabled={assigned} value={details.needs_helper ? 'yes' : 'no'}
              onChange={e => onChangeDetail('needs_helper', e.target.value === 'yes')}
              className="mt-1 w-full rounded-xl border bg-white p-2.5">
              <option value="no">Tidak perlu</option>
              <option value="yes">Helper · Rp60.000/jam</option>
            </select>
          </label>
        ) : <div>
          <label className="block text-[11px] font-bold text-stone-600 mb-1">Muatan:</label>
          <select
            value={details.item_condition || 'standard'}
            onChange={(e) => onChangeDetail('item_condition', e.target.value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          >
            <option value="standard">Standar</option>
            <option value="heavy">Berat</option>
          </select>
        </div>}
      </div>
    );
  }

  if (serviceType === 'titip_beli') {
    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-stone-600 mb-1">Lokasi Belanja:</label>
            <select
              value={details.shopping_location || ''}
              onChange={(e) => onChangeDetail('shopping_location', e.target.value || null)}
              className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
            >
              <option value="">Belum ditentukan</option>
              {SHOPPING_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="manual-item-count" className="block text-[11px] font-bold text-stone-600 mb-1">Jumlah Item:</label>
            <NumericInput
              id="manual-item-count"
              required
              min="1"
              max="100"
              value={details.item_count ?? 1}
              onValueChange={(value) => onChangeDetail('item_count', value)}
              className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
            />
          </div>
          <div>
            <label htmlFor="manual-shopping-cost" className="block text-[11px] font-bold text-stone-600 mb-1">Estimasi Belanja (Rp):</label>
            <NumericInput
              id="manual-shopping-cost"
              min="0"
              max="20000000"
              value={details.estimated_items_cost ?? 0}
              onValueChange={(value) => onChangeDetail('estimated_items_cost', value)}
              className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
            />
          </div>
        </div>
        <textarea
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
          <label htmlFor="manual-house-level" className="block text-[11px] font-bold text-stone-600 mb-1">Jenis pembersihan</label>
          <select id="manual-house-level"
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
          <label htmlFor="manual-worker-count" className="block text-[11px] font-bold text-stone-600 mb-1">Jumlah petugas (1–3)</label>
          <NumericInput
            id="manual-worker-count"
            required
            min="1"
            max="3"
            value={details.worker_count ?? 1}
            onValueChange={(value) => onChangeDetail('worker_count', value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          />
        </div>
        <div>
          <label htmlFor="manual-duration" className="block text-[11px] font-bold text-stone-600 mb-1">Durasi per petugas (minimal 1 jam)</label>
          <NumericInput
            id="manual-duration"
            required
            decimal
            min="1"
            max="12"
            value={details.duration_hours ?? 2}
            onValueChange={(value) => onChangeDetail('duration_hours', value)}
            className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      <div>
        <label className="block text-[11px] font-bold text-stone-600 mb-1">Kapasitas Tandon:</label>
        <select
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
        <label htmlFor="manual-tank-count" className="block text-[11px] font-bold text-stone-600 mb-1">Jumlah Unit:</label>
        <NumericInput
          id="manual-tank-count"
          required
          min="1"
          max="10"
          value={details.tank_count ?? 1}
          onValueChange={(value) => onChangeDetail('tank_count', value)}
          className="w-full text-xs bg-white border border-stone-300 rounded-xl p-2.5"
        />
      </div>
      <div>
        <label className="block text-[11px] font-bold text-stone-600 mb-1">Kondisi Tandon:</label>
        <select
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
