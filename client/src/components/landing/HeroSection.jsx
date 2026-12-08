import React from 'react';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import samarinda from '../../assets/bg_hero.webp';

export default function HeroSection() {
  const navigate = useNavigate();

  const trackOrder = (event) => {
    event.preventDefault();
    const receipt = String(new FormData(event.currentTarget).get('receipt') || '').trim();
    if (receipt) navigate('/track/' + encodeURIComponent(receipt));
  };

  return (
    <section className="mx-auto grid max-w-6xl gap-7 px-4 pb-8 pt-8 sm:px-6 md:grid-cols-[1fr_0.9fr] md:items-center md:gap-10 md:py-14">
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 text-sm font-bold text-brand-700">
          <MapPin className="size-4" aria-hidden="true" />
          Melayani 10 kecamatan di Samarinda
        </p>
        <h1 className="mt-3 max-w-xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-stone-900 sm:text-5xl lg:text-6xl">
          Antar barang, titip belanja, dan bersih-bersih.
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-stone-700">
          Pilih jasa yang Anda perlukan, cek perkiraan biaya, lalu bayar setelah pekerjaan selesai.
        </p>
        <Link to="/order" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white hover:bg-brand-800">
          Pesan layanan <ArrowRight className="size-4" aria-hidden="true" />
        </Link>

        <form id="lacak" onSubmit={trackOrder} className="mt-6 max-w-md scroll-mt-24 border-t border-stone-200 pt-4">
          <label htmlFor="landing-receipt" className="mb-2 block text-sm font-bold text-stone-800">Lacak pesanan</label>
          <div className="flex gap-2">
            <input
              id="landing-receipt"
              name="receipt"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={64}
              placeholder="Masukkan nomor resi"
              required
              className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-base"
            />
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-bold text-stone-800 hover:bg-stone-100">
              <Search className="hidden size-4 sm:block" aria-hidden="true" /> Lacak
            </button>
          </div>
        </form>
      </div>

      <img
        src={samarinda}
        alt="Ilustrasi Samarinda dengan jembatan, tepian sungai, dan kurir disuruhsuruh"
        width="2752"
        height="1536"
        fetchPriority="high"
        className="aspect-[2.6] w-full rounded-2xl bg-orange-100 object-cover object-[center_70%] md:aspect-[1.1]"
      />
    </section>
  );
}
