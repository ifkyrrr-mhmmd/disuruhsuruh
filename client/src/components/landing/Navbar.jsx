import React from 'react';
import { Link } from 'react-router-dom';

export default function Navbar() {
  return (
    <header className="border-b border-stone-200 bg-[#FAF7F2]">
      <nav aria-label="Navigasi utama" className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="inline-flex min-h-11 shrink-0 items-center text-lg font-extrabold tracking-tight text-stone-900">
          disuruh<span className="text-brand-700">suruh</span>
        </Link>
        <div className="flex items-center gap-4 text-sm font-bold text-stone-700 sm:gap-6">
          <a href="#layanan" className="inline-flex min-h-11 items-center hover:text-brand-800">Layanan</a>
          <a href="#lacak" className="inline-flex min-h-11 items-center hover:text-brand-800">Lacak</a>
          <a href="#faq" className="hidden min-h-11 items-center hover:text-brand-800 sm:inline-flex">Bantuan</a>
        </div>
      </nav>
    </header>
  );
}
