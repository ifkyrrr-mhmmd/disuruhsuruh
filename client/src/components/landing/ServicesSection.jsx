import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CUSTOMER_SERVICES, HOUSE_CLEANING_LEVELS, TANK_CAPACITIES } from '../../features/order/constants';
import { formatRupiah } from '../../lib/utils';

const RATES = {
  antar_barang: 'Motor mulai Rp15.000 · Pickup mulai Rp175.000',
  titip_beli: 'Mulai Rp20.000 untuk ongkir dan jasa belanja',
  cleaning_rumah: 'Mulai Rp60.000 per orang per jam + transport',
  cleaning_tandon: 'Mulai Rp150.000 per tandon + transport',
};

function DeliveryEstimate() {
  const [vehicle, setVehicle] = useState('motor');
  const [distance, setDistance] = useState(3);
  const pickup = vehicle === 'mobil';
  const estimate = (pickup ? 175000 : 15000) + Math.max(0, distance - 3) * (pickup ? 10000 : 2000);

  return (
    <div className="mt-3 space-y-3">
      <label className="block text-sm font-semibold text-stone-700">
        Kendaraan
        <select value={vehicle} onChange={(event) => setVehicle(event.target.value)} className="ml-2 rounded-lg border border-stone-300 bg-white px-2 py-2">
          <option value="motor">Motor</option>
          <option value="mobil">Pickup</option>
        </select>
      </label>
      <label className="block text-sm font-semibold text-stone-700">
        Jarak perkiraan ({distance} km)
        <input type="range" min={1} max={25} value={distance} onChange={(event) => setDistance(Number(event.target.value))} className="mt-2 block w-full accent-brand-700" />
      </label>
      <p className="text-sm text-stone-700">Tarif dasar dan jarak <output className="font-bold text-brand-800">{formatRupiah(estimate)}</output></p>
      <p className="text-sm text-stone-600">Perkiraan ini belum memasukkan biaya tambahan, seperti titik singgah.</p>
    </div>
  );
}

export default function ServicesSection() {
  return (
    <section id="layanan" className="scroll-mt-6 border-y border-stone-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 md:py-14">
        <h2 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">Pilih layanan</h2>
        <div className="mt-4 grid gap-x-8 gap-y-0 md:grid-cols-2">
          {CUSTOMER_SERVICES.map(({id, title, description, icon: Icon}) => (
            <article key={id} className="flex min-w-0 gap-3 border-t border-stone-200 py-5 sm:gap-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-extrabold text-stone-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-stone-600">{description}</p>
                <p className="mt-2 text-sm font-bold text-brand-800">{RATES[id]}</p>
                {id !== 'titip_beli' && (
                  <details className="mt-2 text-sm text-stone-700">
                    <summary className="cursor-pointer py-2 font-semibold">Rincian tarif</summary>
                    {id === 'antar_barang' && <DeliveryEstimate />}
                    {id === 'cleaning_rumah' && (
                      <ul className="space-y-1">
                        {HOUSE_CLEANING_LEVELS.map((rate) => <li key={rate.id}>{rate.label} · {rate.rateLabel}</li>)}
                        <li>Minimal 2 jam. Transport mulai Rp20.000 untuk 0–5 km.</li>
                      </ul>
                    )}
                    {id === 'cleaning_tandon' && (
                      <ul className="space-y-1">
                        {TANK_CAPACITIES.map((rate) => <li key={rate.id}>{rate.label} · {rate.priceLabel}</li>)}
                      </ul>
                    )}
                  </details>
                )}
                {id === 'titip_beli' && <p className="mt-2 text-sm text-stone-600">Biaya barang mengikuti struk belanja.</p>}
                <Link to={'/order?service=' + id} className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-brand-800 hover:underline" aria-label={'Pesan ' + title}>
                  Pesan <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
