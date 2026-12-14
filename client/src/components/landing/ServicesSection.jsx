import React from 'react';
import { Link } from 'react-router-dom';
import antarImage from '../../assets/landing/antar.webp';
import titipImage from '../../assets/landing/titip.webp';
import rumahImage from '../../assets/landing/rumah.webp';
import tandonImage from '../../assets/landing/tandon.webp';

const services = [
  {
    id: 'antar_barang',
    name: 'Antar barang',
    description: 'Kirim paket atau barang besar.',
    rate: 'Mulai Rp15.000',
    image: antarImage,
  },
  {
    id: 'titip_beli',
    name: 'Titip beli',
    description: 'Biaya barang dibayar terpisah sesuai struk.',
    rate: 'Jasa mulai Rp20.000',
    image: titipImage,
  },
  {
    id: 'cleaning_rumah',
    name: 'Bersih rumah & kos',
    description: 'Minimal 2 jam. Biaya transport terpisah.',
    rate: 'Mulai Rp60.000 per orang per jam',
    image: rumahImage,
  },
  {
    id: 'cleaning_tandon',
    name: 'Bersih tandon',
    description: 'Kuras toren air. Biaya transport terpisah.',
    rate: 'Mulai Rp150.000 per tandon',
    image: tandonImage,
  },
];

export default function ServicesSection() {
  return (
    <section id="layanan" aria-labelledby="layanan-heading" className="scroll-mt-24 bg-white py-10 sm:py-14 lg:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <header className="mx-auto mb-5 max-w-lg text-center sm:mb-7">
          <h2 id="layanan-heading" className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">
            Layanan Kami
          </h2>
          <p className="mt-2 text-sm text-stone-700 sm:text-base">Pesan di Samarinda, bayar setelah selesai.</p>
        </header>

        <ul role="list" className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {services.map(({ id, name, description, rate, image }) => (
            <li key={id} className="min-w-0">
              <Link
                to={'/order?service=' + id}
                aria-labelledby={id + '-title'}
                aria-describedby={id + '-rate'}
                className="group grid h-full min-h-11 grid-cols-[clamp(4.75rem,25vw,7.5rem)_minmax(0,1fr)] overflow-hidden rounded-xl border border-stone-200 bg-white hover:border-brand-400 hover:bg-brand-50/30 focus-visible:ring-2 focus-visible:ring-brand-700 sm:flex sm:flex-col"
              >
                <img
                  src={image}
                  alt=""
                  width="720"
                  height="360"
                  loading="lazy"
                  decoding="async"
                  className="aspect-square h-auto w-full self-center rounded-lg bg-orange-50 object-cover max-sm:ml-2 max-sm:w-[calc(100%-0.5rem)] sm:aspect-[2/1] sm:rounded-none"
                />
                <div className="flex min-w-0 flex-1 flex-col px-3 py-3 sm:p-4">
                  <h3 id={id + '-title'} className="text-base font-bold leading-snug text-stone-900 group-hover:text-brand-800 sm:text-lg">{name}</h3>
                  <p className="mt-1 text-sm leading-snug text-stone-700">{description}</p>
                  <p id={id + '-rate'} className="mt-auto pt-2 text-sm font-bold leading-snug text-stone-900">{rate}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
