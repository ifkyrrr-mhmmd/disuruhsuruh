import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { OrderProvider, useOrder } from './OrderContext';
import ServiceSelector from './ServiceSelector';
import SamarindaMapPicker from '../map/SamarindaMapPicker';
import DynamicServiceFields from './DynamicServiceFields';
import PriceBreakdownCard from './PriceBreakdownCard';
import CustomerContactForm from './CustomerContactForm';

const WIZARD_STEPS = [
  { num: 1, title: 'Layanan' },
  { num: 2, title: 'Lokasi & Peta' },
  { num: 3, title: 'Rincian & Pesan' },
];

function OrderWizardContent() {
  const { step, setStep } = useOrder();
  const prevStepRef = useRef(step);
  const isForward = step >= prevStepRef.current;

  useEffect(() => {
    prevStepRef.current = step;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [step]);

  const sliderTransition = isForward
    ? 'right 0.35s cubic-bezier(0.1, 0.85, 0.25, 1), left 0.48s cubic-bezier(0.34, 1.25, 0.64, 1)'
    : 'left 0.35s cubic-bezier(0.1, 0.85, 0.25, 1), right 0.48s cubic-bezier(0.34, 1.25, 0.64, 1)';

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-charcoal-900 pb-20">
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-charcoal-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </Link>
          <span className="text-xs font-semibold text-stone-500">Formulir Pesanan</span>
        </div>
      </header>

      <div className="bg-white border-b border-stone-200 py-4 px-4 sticky top-14 z-20">
        <div className="max-w-xl mx-auto flex items-center justify-between relative">
          <div className="absolute left-12 right-12 top-4 -translate-y-1/2 h-0.5 bg-stone-200 z-0">
            <div
              className="h-full bg-brand-600 transition-all duration-300"
              style={{ width: step === 1 ? '0%' : step === 2 ? '50%' : '100%' }}
            />
          </div>

          <div className="absolute inset-x-0 top-0 h-8 pointer-events-none z-10" style={{ filter: 'url(#goo)' }}>
            <div className="absolute top-0 w-8 h-8 rounded-full bg-brand-600" style={{ left: '32px' }} />
            <div
              className="absolute top-0 w-8 h-8 rounded-full bg-brand-600 transition-all duration-300"
              style={{
                left: 'calc(50% - 16px)',
                opacity: step >= 2 ? 1 : 0,
                transform: step >= 2 ? 'scale(1)' : 'scale(0.5)',
              }}
            />
            <div
              className="absolute top-0 w-8 h-8 rounded-full bg-brand-600 transition-all duration-300"
              style={{
                left: 'calc(100% - 64px)',
                opacity: step >= 3 ? 1 : 0,
                transform: step >= 3 ? 'scale(1)' : 'scale(0.5)',
              }}
            />
            <div
              className="absolute top-0 h-8 rounded-full bg-brand-600"
              style={{
                left: step === 1 ? '32px' : step === 2 ? 'calc(50% - 16px)' : 'calc(100% - 64px)',
                right: step === 1 ? 'calc(100% - 64px)' : step === 2 ? 'calc(50% - 16px)' : '32px',
                transition: sliderTransition,
              }}
            />
          </div>

          {WIZARD_STEPS.map((st) => {
            const isCompleted = step > st.num;
            const isCurrent = step === st.num;

            return (
              <button
                type="button"
                key={st.num}
                disabled={st.num >= step}
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => st.num < step && setStep(st.num)}
                className="w-24 relative z-20 flex flex-col items-center select-none bg-transparent cursor-pointer disabled:cursor-default"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-colors duration-300 ${
                    step >= st.num
                      ? 'text-white bg-transparent'
                      : 'bg-white border-2 border-stone-300 text-stone-400'
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4" /> : st.num}
                </div>
                <span
                  className={`text-[11px] font-bold mt-1.5 transition-colors duration-300 ${
                    isCurrent || isCompleted ? 'text-charcoal-900' : 'text-stone-400'
                  }`}
                >
                  {st.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 pt-6">
        <div key={step} className="wizard-step-enter bg-white rounded-2xl border border-stone-200 shadow-sm p-5 sm:p-7">
          {step === 1 && <ServiceSelector />}
          {step === 2 && <SamarindaMapPicker />}
          {step === 3 && (
            <div className="space-y-6">
              <div className="text-left">
                <h2 className="text-xl sm:text-2xl font-extrabold text-charcoal-900 tracking-tight">
                  Rincian Pesanan & Estimasi Tarif
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  Lengkapi rincian layanan dan periksa transparansi estimasi sebelum mengajukan pesanan.
                </p>
              </div>
              <DynamicServiceFields />
              <PriceBreakdownCard />
              <CustomerContactForm />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function OrderPage() {
  return (
    <OrderProvider>
      <OrderWizardContent />
    </OrderProvider>
  );
}
