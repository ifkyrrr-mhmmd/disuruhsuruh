import LogoutDialog from '../../components/LogoutDialog';
import React, { useState } from 'react';
import { ChartNoAxesCombined, ClipboardList, LogOut, Menu, Star, Users, Volume2, VolumeX } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/Dialog';
import { TabsList, TabsTrigger } from '../../components/ui/Tabs';

const sections = [
  ['ORDERS', 'Operasional Pesanan', ClipboardList],
  ['ANALYTICS', 'Analitik', ChartNoAxesCombined],
  ['ACCOUNTS', 'Kelola Akun', Users],
  ['REVIEWS', 'Penilaian Pelanggan', Star],
];

export default function AdminHeader({ adminName, isMuted, onToggleMute, onLogout }) {
  const [open, setOpen] = useState(false);
  const logo = (
    <div className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
      <span className="brand-mark size-8" />
      <span>
        disuruh<span className="text-brand-600">suruh</span>
      </span>
    </div>
  );
  const nav = (
    <div className="ds-sidebar">
      {logo}
      <TabsList aria-label="Menu Admin" className="mt-10 w-full flex-col items-stretch gap-1">
        {sections.map(([key, title, Icon]) => (
          <TabsTrigger
            value={key}
            key={key}
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl border-0 px-3 text-[13px] data-[state=active]:bg-orange-50 data-[state=active]:text-orange-800 data-[state=active]:shadow-none"
          >
            <Icon size={17} />
            {title}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="mt-auto border-t pt-4">
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={!isMuted}
          className="flex min-h-11 items-center gap-2 text-xs font-semibold"
        >
          {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />} Suara notifikasi{' '}
          {isMuted ? 'mati' : 'aktif'}
        </button>
        <div className="mt-3 flex items-center gap-2">
          <span className="ds-avatar">{adminName?.[0] || 'A'}</span>
          <strong className="flex-1 truncate text-xs" title={adminName}>
            {adminName}
          </strong>
          <LogoutDialog portal="admin" onConfirm={onLogout}>
            <button type="button" className="ds-icon" title="Keluar" aria-label="Keluar dari portal admin">
              <LogOut size={17} />
            </button>
          </LogoutDialog>
        </div>
      </div>
    </div>
  );
  return (
    <>
      {!open && <aside className="fixed inset-y-0 left-0 hidden w-60 border-r bg-white md:block">{nav}</aside>}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-white px-3 py-2 md:hidden">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button className="ds-icon" aria-label="Buka menu admin">
              <Menu size={20} />
            </button>
          </DialogTrigger>
          <DialogContent
            aria-describedby={undefined}
            className="left-0 top-0 h-dvh max-h-none w-72 max-w-[94vw] translate-x-0 translate-y-0 rounded-none p-0 sm:p-0"
          >
            <DialogTitle className="sr-only">Menu admin</DialogTitle>
            {nav}
          </DialogContent>
        </Dialog>
        {logo}
      </header>
    </>
  );
}
