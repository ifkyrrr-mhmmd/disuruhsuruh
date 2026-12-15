import { useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/Dialog';

export default function LogoutDialog({ portal, onConfirm, children }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm();
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent hideClose className="max-w-sm">
        <DialogTitle>Keluar dari akun {portal}?</DialogTitle>
        <DialogDescription className="mt-2 text-sm">
          Kamu perlu masuk lagi untuk membuka dasbor.
        </DialogDescription>
        <div className="mt-6 grid grid-cols-2 gap-3 text-sm font-bold">
          <DialogClose disabled={pending} className="min-h-11 rounded-xl border border-stone-200 hover:bg-stone-50">
            Batal
          </DialogClose>
          <button
            type="button"
            disabled={pending}
            onClick={confirm}
            className="min-h-11 rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {pending ? 'Memproses…' : 'Keluar'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
