import React from 'react';
import { Download, LogOut, Plus, RefreshCw, Volume2, VolumeX } from 'lucide-react';

export default function AdminHeader({
  adminName,
  isMuted,
  onToggleMute,
  onOpenManualModal,
  onRefresh,
  onExportCsv,
  onLogout,
}) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-stone-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 flex min-h-16 flex-wrap items-center justify-between gap-2 py-2">
        <div className="flex items-center min-w-0 flex-wrap gap-x-2">
          <span className="font-black text-lg sm:text-xl text-brand-700">
            disuruh<span className="text-charcoal-900">suruh</span>
          </span>
          <span className="hidden sm:inline text-xs bg-stone-100 text-stone-700 border border-stone-200 px-2.5 py-0.5 rounded-md font-bold truncate">
            Admin{adminName ? `: ${adminName}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenManualModal} aria-label="Buat pesanan manual"
            className="flex items-center gap-1.5 text-xs font-bold bg-brand-700 hover:bg-brand-800 text-white px-3 py-2 rounded-xl shadow-sm transition active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Buat pesanan manual</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Aktifkan suara notifikasi' : 'Bisukan suara notifikasi'}
            title={isMuted ? 'Suara Mati' : 'Suara Aktif'}
            className="p-2 text-stone-600 hover:text-charcoal-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-brand-700" />}
          </button>

          <button
            type="button"
            onClick={onRefresh} aria-label="Muat ulang pesanan"
            className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 px-3 py-2 rounded-xl transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Muat ulang</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            title="Ekspor Rekap CSV"
            className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 px-3 py-2 rounded-xl transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">CSV</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="Keluar"
            aria-label="Keluar dari portal admin"
            className="p-2 text-stone-600 hover:text-red-600 rounded-xl hover:bg-red-50 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
