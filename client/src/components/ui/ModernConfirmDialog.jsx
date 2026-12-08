import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './Dialog';

export default function ModernConfirmDialog({
  isOpen,
  title = 'Konfirmasi Tindakan',
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'brand',
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  const isDanger = variant === 'danger';
  const isInfo = variant === 'info';

  return (
    <Dialog
      open={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open && !isLoading && onCancel) {
          onCancel();
        }
      }}
    >
      <DialogContent hideClose className="max-w-sm text-center space-y-4">
        <div className="flex justify-center">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              isDanger
                ? 'bg-red-50 text-red-600 ring-8 ring-red-50/50'
                : isInfo
                ? 'bg-blue-50 text-blue-600 ring-8 ring-blue-50/50'
                : 'bg-brand-50 text-brand-600 ring-8 ring-brand-50/50'
            }`}
          >
            {isDanger ? (
              <AlertTriangle className="w-6 h-6 stroke-[2.2]" />
            ) : isInfo ? (
              <Info className="w-6 h-6 stroke-[2.2]" />
            ) : (
              <CheckCircle2 className="w-6 h-6 stroke-[2.2]" />
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <DialogTitle className="text-center">{title}</DialogTitle>
          {message ? (
            <DialogDescription className="text-center max-w-xs mx-auto">
              {message}
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">{title}</DialogDescription>
          )}
        </div>

        <div className="flex gap-2.5 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              className="flex-1 py-2.5 px-4 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition disabled:opacity-50"
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl text-white transition shadow-sm disabled:opacity-50 ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700 active:scale-95'
                : 'bg-brand-600 hover:bg-brand-700 active:scale-95'
            }`}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
