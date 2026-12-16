import React from 'react';
import { Link } from 'react-router-dom';
import antarSmall from '../../assets/landing/antar-small.webp';
import antarWide from '../../assets/landing/antar-wide.webp';
import titipSmall from '../../assets/landing/titip-small.webp';
import titipWide from '../../assets/landing/titip-wide.webp';
import rumahSmall from '../../assets/landing/rumah-small.webp';
import rumahWide from '../../assets/landing/rumah-wide.webp';
import tandonSmall from '../../assets/landing/tandon-small.webp';
import tandonWide from '../../assets/landing/tandon-wide.webp';

const services = [
  {
    id: 'antar_barang',
    name: 'Antar barang',
    description: 'Kirim paket atau barang besar.',
    rate: 'Mulai Rp15.000',
    small: antarSmall, wide: antarWide,
  },
  {
    id: 'titip_beli',
    name: 'Titip beli',
    description: 'Belanja di pasar, toko, atau apotek.',
    rate: 'Mulai Rp20.000',
    small: titipSmall, wide: titipWide,
  },
  {
    id: 'cleaning_rumah',
    name: 'Bersih rumah & kos',
    description: 'Bersih-bersih dengan harga terjangkau.',
    rate: 'Mulai Rp60.000',
    small: rumahSmall, wide: rumahWide,
  },
  {
    id: 'cleaning_tandon',
    name: 'Bersih tandon',
    description: 'Kuras dan bersihkan toren air.',
    rate: 'Mulai Rp150.000',
    small: tandonSmall, wide: tandonWide,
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
          {services.map(({ id, name, description, rate, small, wide }) => (
            <li key={id} className="min-w-0">
              <Link
                to={'/order?service=' + id}
                className="group grid h-full min-h-11 grid-cols-[clamp(4.75rem,25vw,7.5rem)_minmax(0,1fr)] overflow-hidden rounded-xl border border-stone-200 bg-white hover:border-brand-400 hover:bg-brand-50/30 focus-visible:ring-2 focus-visible:ring-brand-700 sm:flex sm:flex-col"
              >
                <picture className="w-full self-center max-sm:ml-2 max-sm:w-[calc(100%-0.5rem)]">
                  <source media="(min-width: 640px)" srcSet={wide} width="360" height="180" />
                  <img
                    src={small}
                    alt=""
                    width="224"
                    height="224"
                    loading="lazy"
                    decoding="async"
                    className="aspect-square h-auto w-full rounded-lg bg-orange-50 object-cover sm:aspect-[2/1] sm:rounded-none"
                  />
                </picture>
                <div className="flex min-w-0 flex-1 flex-col px-3 py-3 sm:p-4">
                  <h3 className="text-base font-bold leading-snug text-stone-900 group-hover:text-brand-800 sm:text-lg">{name}</h3>
                  <p className="mt-1 text-sm leading-snug text-stone-700">{description}</p>
                  <p className="mt-auto pt-2 text-sm font-bold leading-snug text-stone-900">{rate}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
