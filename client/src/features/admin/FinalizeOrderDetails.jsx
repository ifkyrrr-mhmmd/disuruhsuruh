import React, { useId } from 'react';
import { formatRupiah } from '../../lib/utils';

const DETAIL_FIELDS = [
  ['vehicle_type', 'Kendaraan'],
  ['additional_stops', 'Jumlah mampir'],
  ['stop_notes', 'Catatan mampir'],
  ['urgency_level', 'Prioritas'],
  ['item_condition', 'Kondisi barang'],
  ['item_notes', 'Catatan barang'],
  ['shopping_location', 'Lokasi belanja'],
  ['shopping_address', 'Alamat toko'],
  ['route_distance_km', 'Jarak toko ke pelanggan'],
  ['item_count', 'Jumlah barang'],
  ['store_count', 'Jumlah toko'],
  ['difficulty_item', 'Kesulitan belanja'],
  ['shopping_list', 'Daftar belanja'],
  ['estimated_items_cost', 'Perkiraan harga barang'],
  ['dirt_level', 'Tingkat kotoran'],
  ['worker_count', 'Jumlah petugas'],
  ['duration_hours', 'Lama pengerjaan'],
  ['property_type', 'Jenis tempat'],
  ['cleaner_gender_preference', 'Pilihan petugas'],
  ['tank_count', 'Jumlah tandon'],
  ['tank_capacity_label', 'Kapasitas tandon'],
  ['tank_position', 'Posisi tandon'],
  ['cleaning_notes', 'Catatan pengerjaan'],
];

const VALUE_LABELS = {
  motor: 'Motor', mobil: 'Mobil', normal: 'Biasa', reguler: 'Biasa', urgent: 'Mendesak',
  standard: 'Biasa', heavy: 'Berat', sederhana: 'Sederhana', 'sedang/banyak': 'Sedang / banyak',
  'sulit/khusus': 'Sulit / khusus', 'light cleaning': 'Ringan', 'general cleaning': 'Sedang',
  'heavy cleaning': 'Berat', kotor_berat: 'Kotor berat', ekstrem: 'Ekstrem',
  kos: 'Kos', rumah: 'Rumah', kantor: 'Kantor / ruko',
  bawah: 'Bawah / halaman', atap: 'Atap / dak', menara: 'Menara',
  bebas: 'Bebas', wanita: 'Perempuan', pria: 'Laki-laki',
};

const numberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export default function FinalizeOrderDetails({ detail, actual = false }) {
  const headingId = useId();
  const rows = DETAIL_FIELDS.flatMap(([key, label]) => {
    const value = detail?.[key];
    if (value == null || value === '' || value === '-') return [];
    if (actual && (key === 'estimated_items_cost' || (key === 'shopping_location' && detail.shopping_address))) return [];
    if (key === 'estimated_items_cost' && !Number(value)) return [];
    if (key === 'estimated_items_cost') return [[label, formatRupiah(value)]];
    if (key === 'route_distance_km') {
      return [[detail.route_is_estimate ? 'Perkiraan jarak toko ke pelanggan' : label, `${numberFormat.format(value)} km`]];
    }
    if (key === 'duration_hours') return [[label, `${numberFormat.format(value)} jam`]];
    return [[label, key === 'shopping_list' || key.endsWith('_notes') || key === 'shopping_address' ? value : (VALUE_LABELS[value] ?? value)]];
  });

  return (
    <section aria-labelledby={headingId} className={`min-w-0 rounded-xl border p-3.5 ${actual ? 'border-amber-200 bg-amber-50/60' : 'border-stone-200 bg-stone-50'}`}>
      <h3 id={headingId} className="mb-2 text-sm font-bold text-stone-900">{actual ? 'Kondisi aktual di lapangan' : 'Kondisi awal pelanggan'}</h3>
      {rows.length ? (
        <dl className="divide-y divide-stone-200/80 text-xs">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 py-1.5">
              <dt className="text-stone-600">{label}</dt>
              <dd className="whitespace-pre-line break-words font-semibold text-stone-900">{value}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="text-xs text-stone-600">Belum ada rincian.</p>}
    </section>
  );
}
