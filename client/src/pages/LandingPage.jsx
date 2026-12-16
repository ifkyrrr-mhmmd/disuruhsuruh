import React, { useEffect, useState } from 'react';
import 'lenis/dist/lenis.css';
import Navbar from '../components/landing/Navbar';
import HeroSection from '../components/landing/HeroSection';
import ServicesSection from '../components/landing/ServicesSection';
import OrderStepsSection from '../components/landing/OrderStepsSection';
import StickyBottomBar from '../components/landing/StickyBottomBar';
import { Link } from 'react-router-dom';
import { useAdminPhone } from '../context/AdminContact';
import { createWaLink } from '../lib/utils';
import {
  RiArrowDownSLine,
  RiWhatsappLine,
} from 'react-icons/ri';

export default function LandingPage() {
  const adminPhone = useAdminPhone();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('landing-scroll');

    let lenis;
    let disposed = false;
    if (window.matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
      import('lenis').then(({ default: Lenis }) => {
        if (disposed) return;
        lenis = new Lenis({
          autoRaf: true,
          anchors: true,
          duration: 1.05,
          easing: (progress) => 1 - (1 - progress) ** 3,
          wheelMultiplier: 0.95,
        });
      }).catch(() => { /* Native scrolling remains available. */ });
    }

    return () => {
      disposed = true;
      lenis?.destroy();
      root.classList.remove('landing-scroll');
    };
  }, []);

  const faqs = [
    {
      q: 'Wilayah mana saja yang dilayani oleh disuruhsuruh?',
      a: 'Kami melayani seluruh 10 kecamatan administratif Kota Samarinda: Samarinda Kota, Samarinda Ulu, Samarinda Ilir, Samarinda Utara, Samarinda Seberang, Sungai Pinang, Sungai Kunjang, Sambutan, Loa Janan Ilir, dan Palaran.',
    },
    {
      q: 'Metode pembayaran apa saja yang tersedia dan kapan harus membayar?',
      a: 'Pembayaran dilakukan setelah layanan selesai dikerjakan mitra. Anda bebas memilih Tunai (COD) atau QRIS Dinamis, bahkan bisa menukar metode pembayaran langsung dari halaman pelacakan sebelum tagihan lunas.',
    },
    {
      q: 'Apakah estimasi tarif awal bisa berubah jika kondisi lapangan berbeda?',
      a: 'Estimasi awal berpatokan pada detail yang Anda isi. Jika kondisi lapangan berbeda (misalnya durasi cleaning bertambah atau muatan ternyata berat), mitra akan mengajukan penyesuaian yang wajib diperiksa dan disetujui Admin sebelum tagihan final terbit.',
    },
    {
      q: 'Bagaimana jika barang titip beli di toko atau pasar ternyata kosong?',
      a: 'Biaya barang belanja ditagihkan terpisah sesuai struk asli. Jika pesanan sudah terbayar namun barang kosong atau toko tutup, dana Anda dijamin kembali 100% melalui verifikasi Admin.',
    },
    {
      q: 'Apakah pelanggan wajib membuat akun atau install aplikasi?',
      a: 'Tidak perlu. Anda cukup memesan langsung lewat browser dan langsung menerima nomor resi unik untuk pelacakan real-time.',
    },
  ];

  const [openFaq, setOpenFaq] = useState(null);

  const toggleFaq = (idx) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  return (
    <div className="min-h-screen bg-cream text-stone-900 pb-20 md:pb-0 font-sans selection:bg-orange-100 selection:text-orange-900">
      <Navbar />

      <main>
        <HeroSection />

        <ServicesSection />

        <OrderStepsSection />

        {/* FAQ */}
        <section className="py-16 md:py-24 bg-white scroll-mt-24" id="faq">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-4 space-y-5">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                    FAQ
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight mt-1">
                    Pertanyaan yang Sering Diajukan
                  </h2>
                  <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                    Informasi transparan seputar 10 kecamatan Samarinda, rincian tarif, dan pembayaran setelah selesai.
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-stone-200/90 shadow-sm space-y-3">
                  <h3 className="text-sm font-bold text-stone-900">
                    Punya kebutuhan khusus atau layanan di luar daftar?
                  </h3>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Admin kami siap membantu penawaran khusus dan penugasan mitra secara langsung via WhatsApp.
                  </p>
                  <a
                    href={createWaLink(adminPhone, 'Halo Admin disuruhsuruh, saya mau tanya layanan')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition"
                  >
                    <RiWhatsappLine className="w-4 h-4 text-emerald-600" />
                    <span>Tanya Admin via WhatsApp</span>
                  </a>
                </div>
              </div>

              <div className="md:col-span-8 space-y-3">
                {faqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={idx}
                      className="bg-white rounded-xl border border-stone-200/90 overflow-hidden shadow-sm transition"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleFaq(idx)}
                        className="w-full p-5 text-left flex items-center justify-between gap-4 font-bold text-sm text-stone-900 hover:text-brand-600 transition"
                      >
                        <span>{faq.q}</span>
                        <RiArrowDownSLine
                          className={`w-5 h-5 text-stone-400 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-brand-600' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-5 text-xs sm:text-sm text-stone-600 leading-relaxed border-t border-stone-100 pt-3">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="bg-white text-stone-600 pt-12 pb-8 overflow-hidden relative">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8">
            <div className="md:col-span-5 space-y-2.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-extrabold text-stone-900 tracking-tight">
                  disuruh<span className="text-brand-600">suruh</span>
                </span>
                <span className="text-[10px] font-bold tracking-wider uppercase text-stone-400">
                  Samarinda
                </span>
              </div>
              <p className="text-xs text-stone-500 leading-relaxed max-w-sm">
                Layanan antar barang (motor & pickup), titip beli, cleaning rumah & kos, serta cleaning tandon dengan tarif transparan di 10 kecamatan Kota Samarinda.
              </p>
              <p className="text-xs text-stone-500 font-medium">
                Setiap hari · 08.00–22.00 WITA
              </p>
            </div>

            <div className="md:col-span-4 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-900 block">
                Layanan Kami
              </span>
              <ul className="text-xs space-y-2">
                <li>
                  <Link to="/order?service=antar_barang" className="hover:text-brand-600 transition">
                    Antar Barang (Motor & Mobil Pickup)
                  </Link>
                </li>
                <li>
                  <Link to="/order?service=titip_beli" className="hover:text-brand-600 transition">
                    Titip Beli / Jastip Pasar & Toko
                  </Link>
                </li>
                <li>
                  <Link to="/order?service=cleaning_rumah" className="hover:text-brand-600 transition">
                    Cleaning Rumah & Kamar Kos
                  </Link>
                </li>
                <li>
                  <Link to="/order?service=cleaning_tandon" className="hover:text-brand-600 transition">
                    Cleaning Tandon / Toren Air
                  </Link>
                </li>
                <li>
                  <a href={createWaLink(adminPhone, 'Halo kak, saya ingin menanyakan layanan lainnya yang tersedia di disuruhsuruh Samarinda.')}
                    target="_blank" rel="noopener noreferrer" className="hover:text-brand-600 transition">
                    Jasa Lainnya
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-900 block">
                Bantuan
              </span>
              <a
                href={createWaLink(adminPhone, 'Halo Admin disuruhsuruh')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3.5 py-2 rounded-xl transition"
              >
                <RiWhatsappLine className="w-4 h-4 text-emerald-600" />
                <span>WhatsApp: {adminPhone}</span>
              </a>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-400 gap-3">
            <p>&copy; {new Date().getFullYear()} disuruhsuruh Samarinda. Hak cipta dilindungi.</p>
          </div>

          <div aria-hidden="true" className="text-[min(11vw,9rem)] font-black text-stone-900/[0.03] leading-none text-center select-none pointer-events-none tracking-tighter mt-4 overflow-hidden pb-3">
            disuruhsuruh
          </div>
        </div>
      </footer>

      <StickyBottomBar />
    </div>
  );
}
