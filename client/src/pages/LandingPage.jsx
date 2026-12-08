import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, MessageCircle } from 'lucide-react';
import Navbar from '../components/landing/Navbar';
import HeroSection from '../components/landing/HeroSection';
import ServicesSection from '../components/landing/ServicesSection';
import FloatingChatWidget from '../features/chat/FloatingChatWidget';

const steps = [
  ['Pilih jasa dan lokasi', 'Tentukan titik jemput, tujuan, atau lokasi pengerjaan di Samarinda.'],
  ['Periksa perkiraan biaya', 'Lengkapi rincian jasa, lalu cek perkiraan biaya sebelum mengirim pesanan.'],
  ['Pantau dan bayar', 'Simpan nomor resi. Bayar tunai atau lewat QRIS setelah mitra menyelesaikan pekerjaan.'],
];

const faqs = [
  ['Wilayah mana saja yang dilayani?', 'Kami melayani Samarinda Kota, Samarinda Ulu, Samarinda Ilir, Samarinda Utara, Samarinda Seberang, Sungai Pinang, Sungai Kunjang, Sambutan, Loa Janan Ilir, dan Palaran.'],
  ['Kapan saya harus membayar?', 'Bayar setelah layanan selesai. Anda masih bisa beralih antara tunai dan QRIS lewat halaman pelacakan selama tagihan belum lunas.'],
  ['Apakah perkiraan biaya bisa berubah?', 'Bisa, misalnya jika durasi bersih-bersih bertambah atau barang ternyata lebih berat. Mitra mengajukan perubahan, lalu Admin memeriksa sebelum tagihan akhir diterbitkan.'],
  ['Bagaimana jika barang titip beli kosong?', 'Biaya barang mengikuti struk. Jika Anda sudah membayar, hubungi Admin untuk memeriksa pengembalian dana.'],
  ['Apakah saya perlu membuat akun?', 'Anda bisa langsung memesan dari halaman ini. Simpan nomor resi yang muncul setelah pesanan dikirim.'],
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900">
      <Navbar />
      <main>
        <HeroSection />
        <ServicesSection />
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-14" id="alur">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Cara pesan</h2>
          <ol className="mt-5 grid gap-5 md:grid-cols-3 md:gap-8">
            {steps.map(([title, description], index) => (
              <li key={title} className="flex gap-3 md:block">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-900">{index + 1}</span>
                <div>
                  <h3 className="font-bold md:mt-3">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section id="faq" className="border-y border-stone-200 bg-white">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-[1fr_1.65fr] md:gap-12 md:py-14">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Butuh bantuan?</h2>
              <p className="mt-2 text-sm text-stone-600">Untuk kebutuhan khusus, hubungi Admin lewat WhatsApp.</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <a href="https://wa.me/6285332455999" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-emerald-800 hover:underline">
                  <MessageCircle className="size-4" aria-hidden="true" /> Hubungi Admin
                </a>
                <FloatingChatWidget />
              </div>
            </div>
            <div className="divide-y divide-stone-200 border-y border-stone-200">
              {faqs.map(([question, answer]) => (
                <details key={question} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold">
                    {question}
                    <ChevronDown className="size-4 shrink-0 text-stone-600 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="pb-4 pr-5 text-sm leading-relaxed text-stone-700">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-4 px-4 py-6 sm:px-6">
        <div>
          <p className="font-extrabold">disuruhsuruh Samarinda</p>
          <p className="mt-1 text-sm text-stone-600">Jam reguler 07.30–22.00 WITA. Pesanan malam hingga 06.00 WITA menyesuaikan tarif.</p>
        </div>
        <nav aria-label="Portal operasional" className="flex flex-wrap gap-4 text-sm font-bold text-stone-700">
          <Link to="/mitra/login" className="inline-flex min-h-11 items-center hover:underline">Portal Mitra</Link>
          <Link to="/admin/login" className="inline-flex min-h-11 items-center hover:underline">Portal Admin</Link>
        </nav>
      </footer>
    </div>
  );
}
