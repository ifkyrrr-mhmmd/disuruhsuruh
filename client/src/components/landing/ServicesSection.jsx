import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RiMotorbikeLine,
  RiTruckLine,
  RiShoppingBag3Line,
  RiSparkling2Line,
  RiDropLine,
  RiArrowRightLine,
  RiCheckLine,
  RiMapPinLine,
} from 'react-icons/ri';
import { formatRupiah } from '../../lib/utils';

export default function ServicesSection() {
  const [vehicle, setVehicle] = useState('motor');
  const [jarakKm, setJarakKm] = useState(3);

  const extraKm = jarakKm > 3 ? Math.ceil(jarakKm - 3) : 0;
  const estimasiTarif =
    vehicle === 'mobil'
      ? 175000 + extraKm * 10000
      : 15000 + extraKm * 2000;

  return (
    <section className="py-16 md:py-24 bg-cream border-b border-stone-200/80 scroll-mt-24" id="layanan">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-xl mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
            Layanan Resmi SOP Samarinda
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight mt-1">
            Empat Bantuan Utama di Samarinda
          </h2>
          <p className="text-sm sm:text-base text-stone-600 mt-2">
            Estimasi tarif transparan sejak awal, dikerjakan mitra terverifikasi di 10 kecamatan Samarinda, dan dibayar setelah selesai.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Kartu 1: Antar Barang Motor & Mobil Pickup (7 cols) */}
          <div className="md:col-span-7 bg-white rounded-2xl border border-stone-200/90 p-7 flex flex-col justify-between shadow-sm hover:border-orange-300 transition duration-200">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center font-bold">
                  {vehicle === 'mobil' ? (
                    <RiTruckLine className="w-5 h-5" />
                  ) : (
                    <RiMotorbikeLine className="w-5 h-5" />
                  )}
                </div>
                <span className="text-xs font-bold text-brand-700 bg-orange-50/80 border border-orange-200/70 px-2.5 py-1 rounded-lg">
                  Motor Rp15rb · Pickup Rp175rb (0-3 km)
                </span>
              </div>

              <h3 className="text-xl font-bold text-stone-900 tracking-tight">
                Antar Barang (Motor & Mobil Pickup)
              </h3>

              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Kirim dokumen, makanan, paket dagangan dengan motor, atau angkut barang besar dan pindahan memakai armada pickup dan supir di seluruh Samarinda.
              </p>

              {/* Simulasi Tarif Interaktif SOP Bab 1 & Bab 2 */}
              <div className="bg-[#FAF7F2] border border-stone-200/80 rounded-xl p-3.5 my-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex bg-white border border-stone-200 rounded-lg p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setVehicle('motor')}
                      className={`px-2.5 py-1 rounded-md transition ${
                        vehicle === 'motor' ? 'bg-brand-600 text-white' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Motor
                    </button>
                    <button
                      type="button"
                      onClick={() => setVehicle('mobil')}
                      className={`px-2.5 py-1 rounded-md transition ${
                        vehicle === 'mobil' ? 'bg-brand-600 text-white' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Pickup / Mobil
                    </button>
                  </div>
                  <span className="font-bold text-xs text-stone-900 bg-white border border-stone-200/80 px-2.5 py-0.5 rounded-lg">
                    {jarakKm} km
                  </span>
                </div>

                <input
                  type="range"
                  min="1"
                  max="20"
                  step="0.5"
                  value={jarakKm}
                  onChange={(e) => setJarakKm(Number(e.target.value))}
                  aria-label="Simulasi jarak rute kilometer"
                  className="w-full accent-orange-600 cursor-pointer h-2 bg-stone-200 rounded-lg"
                />
                <div className="flex items-center justify-between pt-0.5 text-xs">
                  <span className="text-stone-500">Tarif Dasar SOP (Layer 1):</span>
                  <span className="text-base font-black text-brand-700">
                    {formatRupiah(estimasiTarif)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-4 text-xs text-stone-700">
                <div className="flex items-center gap-2 p-2.5 bg-stone-50 rounded-lg">
                  <RiCheckLine className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>Motor +Rp2.000/km · Pickup +Rp10.000/km</span>
                </div>
                <div className="flex items-center gap-2 p-2.5 bg-stone-50 rounded-lg">
                  <RiCheckLine className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>Dukung multi-stop, urgent & helper</span>
                </div>
              </div>
            </div>

            <Link
              to="/order?service=antar_barang"
              className="inline-flex items-center justify-between w-full p-3.5 bg-stone-50 hover:bg-orange-50 hover:text-brand-700 rounded-xl border border-stone-200 text-xs font-bold text-stone-900 transition"
            >
              <span>Pesan Antar Barang</span>
              <RiArrowRightLine className="w-4 h-4 text-brand-600" />
            </Link>
          </div>

          {/* Kartu 2: Titip Beli & Jastip (5 cols) */}
          <div className="md:col-span-5 bg-white rounded-2xl border border-stone-200/90 p-7 flex flex-col justify-between shadow-sm hover:border-orange-300 transition duration-200">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center font-bold">
                  <RiShoppingBag3Line className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-brand-700 bg-orange-50/80 border border-orange-200/70 px-2.5 py-1 rounded-lg">
                  Mulai Rp20.000
                </span>
              </div>

              <h3 className="text-xl font-bold text-stone-900 tracking-tight">
                Titip Beli & Jastip Pasar
              </h3>

              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Belanja di Pasar Segiri, Pasar Pagi, apotek, swalayan, hingga toko bangunan. Ongkir motor mulai Rp15.000 ditambah fee jasa mulai Rp5.000.
              </p>

              <div className="my-5 space-y-1.5">
                <span className="text-[11px] font-semibold text-stone-500 block">
                  Lokasi Belanja Populer:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['Pasar Segiri', 'Pasar Pagi', 'Apotek', 'Mall Lembuswana'].map((loc) => (
                    <span
                      key={loc}
                      className="inline-flex items-center gap-1 bg-orange-50/70 text-brand-700 border border-orange-200/60 rounded-lg px-2.5 py-1 text-xs font-semibold"
                    >
                      <RiMapPinLine className="w-3.5 h-3.5" />
                      {loc}
                    </span>
                  ))}
                </div>
              </div>

              <div className="my-5 p-3 bg-stone-50 rounded-xl text-xs text-stone-700 space-y-1">
                <span className="font-bold text-stone-900 block">Harga Barang Transparan Sesuai Struk:</span>
                <span className="text-stone-500">
                  Biaya belanja ditagihkan terpisah sesuai struk asli toko dan dilindungi garansi refund 100% bila stok kosong.
                </span>
              </div>
            </div>

            <Link
              to="/order?service=titip_beli"
              className="inline-flex items-center justify-between w-full p-3.5 bg-stone-50 hover:bg-orange-50 hover:text-brand-700 rounded-xl border border-stone-200 text-xs font-bold text-stone-900 transition"
            >
              <span>Pesan Titip Beli</span>
              <RiArrowRightLine className="w-4 h-4 text-brand-600" />
            </Link>
          </div>

          {/* Kartu 3: Cleaning Rumah & Kos (6 cols) */}
          <div className="md:col-span-6 bg-white rounded-2xl border border-stone-200/90 p-7 flex flex-col justify-between gap-5 shadow-sm hover:border-orange-300 transition duration-200">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center font-bold">
                  <RiSparkling2Line className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-brand-700 bg-orange-50/80 border border-orange-200/70 px-2.5 py-1 rounded-lg">
                  Mulai Rp60rb / org / jam (Min. 2 Jam)
                </span>
              </div>

              <h3 className="text-xl font-bold text-stone-900 tracking-tight">
                Cleaning Rumah & Kamar Kos
              </h3>

              <p className="text-sm text-stone-600 leading-relaxed">
                Pilihan paket Light (Rp60rb), General (Rp75rb), hingga Heavy Cleaning (mulai Rp90rb) per orang/jam. Alat & chemical standar dari tim kami, tersedia pilihan mitra wanita untuk kos putri.
              </p>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-stone-600">
                <span className="bg-stone-50 border border-stone-200 px-2.5 py-1 rounded-lg">
                  Transport Basecamp mulai Rp20rb (0-5 km)
                </span>
                <span className="bg-orange-50 text-brand-700 border border-orange-200/70 px-2.5 py-1 rounded-lg">
                  Tersedia Mitra Wanita
                </span>
              </div>
            </div>

            <Link
              to="/order?service=cleaning_rumah"
              className="inline-flex items-center justify-between w-full p-3.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-[0.98]"
            >
              <span>Pesan Cleaning Rumah & Kos</span>
              <RiArrowRightLine className="w-4 h-4" />
            </Link>
          </div>

          {/* Kartu 4: Cleaning Tandon / Toren (6 cols) */}
          <div className="md:col-span-6 bg-white rounded-2xl border border-stone-200/90 p-7 flex flex-col justify-between gap-5 shadow-sm hover:border-orange-300 transition duration-200">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <RiDropLine className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200/70 px-2.5 py-1 rounded-lg">
                  Mulai Rp150.000 / unit + Transport
                </span>
              </div>

              <h3 className="text-xl font-bold text-stone-900 tracking-tight">
                Cleaning Tandon / Toren Air
              </h3>

              <p className="text-sm text-stone-600 leading-relaxed">
                Layanan 5-Step Tank Treatment: kuras, sedot endapan, deep scrub, tank treatment, dan bilas tuntas untuk tandon 250 L hingga &gt;3.000 L.
              </p>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-stone-600">
                <span className="bg-stone-50 border border-stone-200 px-2.5 py-1 rounded-lg">
                  250-500 L Rp150rb · 600-1000 L Rp200rb
                </span>
                <span className="bg-blue-50 text-blue-700 border border-blue-200/70 px-2.5 py-1 rounded-lg">
                  Atap / Menara / Halaman
                </span>
              </div>
            </div>

            <Link
              to="/order?service=cleaning_tandon"
              className="inline-flex items-center justify-between w-full p-3.5 bg-stone-50 hover:bg-orange-50 hover:text-brand-700 rounded-xl border border-stone-200 text-xs font-bold text-stone-900 transition"
            >
              <span>Pesan Cleaning Tandon</span>
              <RiArrowRightLine className="w-4 h-4 text-brand-600" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
