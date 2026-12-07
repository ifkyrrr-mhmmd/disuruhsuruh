import React, { useState } from 'react';
import Navbar from '../components/landing/Navbar';
import HeroSection from '../components/landing/HeroSection';
import ServicesSection from '../components/landing/ServicesSection';
import StickyBottomBar from '../components/landing/StickyBottomBar';
import { Link } from 'react-router-dom';
import {
  RiMapPin2Line,
  RiCalculatorLine,
  RiEBike2Line,
  RiArrowRightLine,
  RiArrowDownSLine,
  RiWhatsappLine,
} from 'react-icons/ri';

export default function LandingPage() {
  const steps = [
    {
      num: '1',
      title: 'Tandai Titik di Peta Samarinda',
      desc: 'Tentukan lokasi di dalam 10 kecamatan Samarinda. Kecamatan dan jarak rute jalan raya dihitung otomatis.',
      icon: RiMapPin2Line,
    },
    {
      num: '2',
      title: 'Cek Estimasi Tarif Transparan',
      desc: 'Tarif dasar, biaya jarak, dan rincian layanan ditampilkan jelas di awal sebelum pesanan diajukan.',
      icon: RiCalculatorLine,
    },
    {
      num: '3',
      title: 'Mitra Kerjakan & Bayar Setelah Selesai',
      desc: 'Pantau status via nomor resi unik. Setelah pekerjaan selesai, bayar fleksibel via Tunai (COD) atau QRIS.',
      icon: RiEBike2Line,
    },
  ];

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

      <HeroSection />

      <ServicesSection />

      {/* Alur Pemesanan */}
      <section className="py-16 md:py-20 bg-white border-b border-stone-200/80 scroll-mt-24" id="alur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Cara Pesan
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight mt-1">
              Alur Cepat Tanpa Ribet
            </h2>
            <p className="text-sm text-stone-600 mt-2">
              Selesai dalam hitungan menit, langsung dari browser tanpa perlu download aplikasi.
            </p>
          </div>

          <div className="relative">
            <div className="hidden md:block absolute top-1/2 left-10 right-10 h-px bg-stone-200/90 -translate-y-1/2 z-0" />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
              {steps.map((st) => {
                const Icon = st.icon;
                return (
                  <div
                    key={st.num}
                    className="bg-stone-50/90 rounded-2xl p-6 border border-stone-200/90 flex flex-col justify-between hover:border-orange-200 hover:-translate-y-0.5 hover:shadow-md duration-200 transition"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="w-9 h-9 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center font-bold">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-2xl font-black text-stone-300">
                          0{st.num}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-stone-900 tracking-tight">
                        {st.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
                        {st.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/order"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 px-7 py-3.5 rounded-xl shadow-sm transition active:scale-[0.98]"
            >
              <span>Mulai Buat Pesanan</span>
              <RiArrowRightLine className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 md:py-24 bg-cream border-b border-stone-200/80 scroll-mt-24" id="faq">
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
                <h4 className="text-sm font-bold text-stone-900">
                  Punya kebutuhan khusus atau layanan di luar daftar?
                </h4>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Admin kami siap membantu penawaran khusus dan penugasan mitra secara langsung via WhatsApp.
                </p>
                <a
                  href="https://wa.me/6285332455999?text=Halo%20Admin%20disuruhsuruh,%20saya%20mau%20tanya%20layanan"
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

      {/* Footer */}
      <footer className="bg-white text-stone-600 pt-12 pb-8 border-t border-stone-200/80 overflow-hidden relative">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-stone-200">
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
                Jam Layanan Reguler: 07.30 - 22.00 WITA (Order malam 22.00 - 06.00 tersedia dengan penyesuaian tarif malam)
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
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-900 block">
                Bantuan & Portal Internal
              </span>
              <a
                href="https://wa.me/6285332455999?text=Halo%20Admin%20disuruhsuruh"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3.5 py-2 rounded-xl transition"
              >
                <RiWhatsappLine className="w-4 h-4 text-emerald-600" />
                <span>WhatsApp: 0853-3245-5999</span>
              </a>
              <div className="flex items-center gap-3 pt-1 text-[11px] font-semibold text-stone-400">
                <Link to="/mitra/login" className="hover:text-brand-600 transition">
                  Portal Mitra
                </Link>
                <span>·</span>
                <Link to="/admin/login" className="hover:text-brand-600 transition">
                  Portal Admin
                </Link>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-400 gap-3">
            <p>&copy; {new Date().getFullYear()} disuruhsuruh Samarinda. Hak cipta dilindungi.</p>
            <p className="text-[11px]">Cakupan 10 Kecamatan Samarinda · Pembayaran Tunai & QRIS</p>
          </div>

          <div className="text-[12vw] font-black text-stone-900/[0.03] leading-none text-center select-none pointer-events-none tracking-tighter mt-4 -mb-4">
            disuruhsuruh
          </div>
        </div>
      </footer>

      <StickyBottomBar />
    </div>
  );
}
