import React, { lazy, Suspense, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { OrderProvider, useOrder } from './OrderContext';
import ServiceSelector from './ServiceSelector';
import DynamicServiceFields from './DynamicServiceFields';
import PriceBreakdownCard from './PriceBreakdownCard';
import CustomerContactForm from './CustomerContactForm';
import FloatingChatWidget from '../chat/FloatingChatWidget';

const STEPS = ['Layanan', 'Lokasi', 'Rincian'];
const SamarindaMapPicker = lazy(() => import('../map/SamarindaMapPicker'));

function OrderWizardContent() {
  const { step, setStep } = useOrder();
  const headingRef = useRef(null);
  const previousStep = useRef(step);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    window.scrollTo({ top: 0, behavior: 'instant' });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-10">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex min-h-14 max-w-3xl items-center justify-between gap-2 px-4">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-stone-700 hover:text-brand-800">
            <ArrowLeft className="size-4" aria-hidden="true" /> Beranda
          </Link>
          <FloatingChatWidget />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pt-5 sm:pt-8">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
          {['Pilih layanan', 'Tentukan lokasi', 'Lengkapi pesanan'][step - 1]}
        </h1>
        <ol aria-label="Langkah pemesanan" className="my-4 grid grid-cols-3 gap-2 text-sm">
          {STEPS.map((label, index) => {
            const number = index + 1;
            const completed = number < step;
            const current = number === step;
            const content = (
              <>
                <span className={'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ' +
                  (current ? 'bg-brand-700 text-white' : 'bg-stone-200 text-stone-700')}>
                  {completed ? <Check className="size-4" aria-hidden="true" /> : number}
                </span>
                {label}
              </>
            );
            return (
              <li key={label} aria-current={current ? 'step' : undefined}>
                {completed ? (
                  <button type="button" onClick={() => setStep(number)} className="inline-flex min-h-11 w-full items-center gap-1.5 rounded-lg px-1.5 font-semibold text-stone-700 hover:bg-stone-100 sm:gap-2 sm:px-2">
                    {content}
                  </button>
                ) : (
                  <span className={'inline-flex min-h-11 w-full items-center gap-1.5 rounded-lg px-1.5 font-semibold sm:gap-2 sm:px-2 ' +
                    (current ? 'bg-brand-100 text-brand-900' : 'text-stone-600')}>
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-6">
          {step === 1 && <ServiceSelector />}
          {step === 2 && (
            <Suspense fallback={<p role="status" className="px-2 py-8 text-sm text-stone-700">Memuat peta…</p>}>
              <SamarindaMapPicker />
            </Suspense>
          )}
          {step === 3 && (
            <div className="space-y-6">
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
  return <OrderProvider><OrderWizardContent /></OrderProvider>;
}
