import React, { useState } from 'react';
import { BarChart3, ClipboardList, Download, LogOut, Menu, Plus, RefreshCw, Users, Volume2, VolumeX } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/Dialog';
import { TabsList, TabsTrigger } from '../../components/ui/Tabs';

const sections = [
  { value: 'ORDERS', label: 'Operasional Pesanan', icon: ClipboardList },
  { value: 'ACCOUNTS', label: 'Kelola Akun', icon: Users },
  { value: 'ANALYTICS', label: 'Analitik', icon: BarChart3 },
];

const logo = (
  <span className="inline-flex shrink-0 items-center gap-1.5 font-black text-lg sm:text-xl text-stone-900">
    <span aria-hidden="true" className="brand-mark size-7 sm:size-8" />
    <span>disuruh<span className="text-brand-600">suruh</span></span>
  </span>
);

function AdminMenu() {
  const [open, setOpen] = useState(false);
  const sidebar = (
    <>
      <div className="flex h-16 items-center px-6">{logo}</div>
      <TabsList aria-label="Menu Admin" className="flex-col items-stretch gap-1.5 px-3 py-6">
        {sections.map(({ value, label, icon: Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3 py-3 border-transparent hover:bg-stone-100 hover:text-stone-900 data-[state=active]:bg-brand-50 data-[state=active]:text-brand-700 data-[state=active]:border-brand-100 data-[state=active]:shadow-none"
          >
            <Icon className="h-4 w-4" />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </>
  );

  return (
    <>
      {!open && (
        <aside className="fixed inset-y-0 left-0 hidden w-56 overflow-y-auto bg-white shadow-[4px_4rem_12px_-4px_rgba(15,23,42,0.16)] md:block">
          {sidebar}
        </aside>
      )}
      <div className="flex shrink-0 items-center gap-2 md:hidden">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button type="button" aria-label="Buka menu admin" className="-ml-2 grid size-11 place-items-center rounded-xl hover:bg-stone-100">
              <Menu className="h-5 w-5" />
            </button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="left-0 top-0 h-dvh max-h-none w-64 max-w-[90vw] translate-x-0 translate-y-0 rounded-none border-0 bg-white p-0 sm:p-0">
            <DialogTitle className="sr-only">Menu Admin</DialogTitle>
            {sidebar}
          </DialogContent>
        </Dialog>
        <div className="hidden sm:block">{logo}</div>
        <span className="font-extrabold text-sm sm:hidden">Admin</span>
      </div>
    </>
  );
}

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
    <header className="sticky top-0 z-30 bg-white text-stone-700 shadow-[0_4px_12px_-4px_rgba(15,23,42,0.16)]">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center sm:h-16 justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AdminMenu />
          <span className="hidden sm:block text-[11px] bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-md font-bold truncate">
            Admin{adminName ? `: ${adminName}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 max-sm:[&>button]:size-11 max-sm:[&>button]:p-0 max-sm:[&>button]:justify-center max-sm:[&>button]:items-center">
          <button
            type="button"
            onClick={onOpenManualModal}
            className="hidden sm:flex items-center gap-1.5 text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white px-3 py-2 rounded-xl shadow-sm transition active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Order Manual</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Aktifkan suara notifikasi' : 'Bisukan suara notifikasi'}
            title={isMuted ? 'Suara Mati' : 'Suara Aktif'}
            className="flex p-2 bg-stone-100 hover:bg-stone-200 rounded-xl transition"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-brand-600" />}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            aria-label="Muat ulang pesanan"
            className="flex items-center gap-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 px-3 py-2 rounded-xl transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            aria-label="Unduh rekap CSV"
            title="Ekspor Rekap CSV"
            className="flex items-center gap-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 px-3 py-2 rounded-xl transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">CSV</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="Keluar"
            aria-label="Keluar dari portal admin"
            className="flex p-2 text-stone-600 hover:text-red-700 rounded-xl hover:bg-red-50 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
