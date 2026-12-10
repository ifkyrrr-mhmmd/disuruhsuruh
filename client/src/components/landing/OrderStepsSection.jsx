import React from 'react';
import { Link } from 'react-router-dom';
import { RiArrowRightLine } from 'react-icons/ri';
import lokasiImage from '../../assets/landing/lokasi.webp';
import biayaImage from '../../assets/landing/biaya.webp';
import selesaiImage from '../../assets/landing/selesai.webp';

const steps = [
  {
    title: 'Pilih layanan dan lokasi',
    description: 'Tentukan titik jemput, tujuan, atau lokasi pengerjaan di Samarinda.',
    image: lokasiImage,
  },
  {
    title: 'Cek perkiraan biaya',
    description: 'Isi rincian layanan dan lihat perkiraan biaya sebelum mengirim pesanan.',
    image: biayaImage,
  },
  {
    title: 'Pantau pesanan, lalu bayar',
    description: 'Simpan nomor resi untuk cek status. Bayar tunai atau lewat QRIS setelah layanan selesai.',
    image: selesaiImage,
  },
];

export default function OrderStepsSection() {
  return (
    <section id="alur" aria-labelledby="alur-heading" className="scroll-mt-24 bg-white py-10 sm:py-14 lg:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h2 id="alur-heading" className="text-center text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">
          Cara Pesan
        </h2>

        <ol role="list" className="relative mx-auto mt-7 max-w-3xl space-y-10 md:mt-10 md:space-y-12 md:before:absolute md:before:bottom-[3.75rem] md:before:left-1/2 md:before:top-[3.75rem] md:before:w-px md:before:bg-stone-300">
          {steps.map(({ title, description, image }, index) => {
            const textAlignment = index % 2 === 0
              ? 'md:col-start-1 md:text-right'
              : 'md:col-start-3';
            const imageAlignment = index % 2 === 0
              ? 'md:col-start-3 md:justify-self-start'
              : 'md:col-start-1 md:justify-self-end';

            return (
              <li key={title} className="relative grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 md:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] md:items-center md:gap-x-6">
                <span aria-hidden="true" className="relative z-10 col-start-1 row-start-1 grid size-8 place-items-center rounded-full border border-brand-200 bg-white text-sm font-bold text-brand-800 md:col-start-2 md:justify-self-center">
                  {index + 1}
                </span>
                <div className={'col-start-2 row-start-1 pt-0.5 ' + textAlignment}>
                  <h3 className="text-base font-bold leading-snug text-stone-900 sm:text-lg">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-stone-700 sm:text-base">{description}</p>
                </div>
                <img
                  src={image}
                  alt=""
                  width="480"
                  height="240"
                  loading="lazy"
                  decoding="async"
                  className={'col-start-2 aspect-[2/1] w-full max-w-[12rem] rounded-lg bg-orange-50 object-cover md:row-start-1 md:max-w-[15rem] ' + imageAlignment}
                />
                {index < steps.length - 1 && (
                  <span aria-hidden="true" className="pointer-events-none absolute -bottom-10 left-4 top-4 w-px bg-stone-300 md:hidden" />
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-7 text-center sm:mt-8">
          <Link to="/order" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800 focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2">
            Mulai pesan <RiArrowRightLine className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
