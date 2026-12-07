import React from 'react';
import { AlertCircle, CheckCircle, Info } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './Dialog';

export default function ModernAlertDialog({
  isOpen,
  title = 'Pemberitahuan',
  message,
  buttonLabel = 'Mengerti',
  variant = 'error',
  onClose,
}) {
  const isError = variant === 'error';
  const isSuccess = variant === 'success';

  return (
    <Dialog
      open={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open && onClose) {
          onClose();
        }
      }}
    >
      <DialogContent hideClose className="max-w-sm text-center space-y-4">
        <div className="flex justify-center">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              isError
                ? 'bg-red-50 text-red-600 ring-8 ring-red-50/50'
                : isSuccess
                ? 'bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50'
                : 'bg-brand-50 text-brand-600 ring-8 ring-brand-50/50'
            }`}
          >
            {isError ? (
              <AlertCircle className="w-6 h-6 stroke-[2.2]" />
            ) : isSuccess ? (
              <CheckCircle className="w-6 h-6 stroke-[2.2]" />
            ) : (
              <Info className="w-6 h-6 stroke-[2.2]" />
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

        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 text-xs font-bold text-white bg-charcoal-900 hover:bg-black rounded-xl transition shadow-sm active:scale-95"
          >
            {buttonLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
