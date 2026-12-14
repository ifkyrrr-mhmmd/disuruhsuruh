import React from 'react';
import { Star } from 'lucide-react';

export default function OrderReviewDetail({ review }) {
  if (!review) return <p className="text-sm text-stone-600">Pelanggan belum memberi penilaian.</p>;
  const { analysis } = review;
  const positive = analysis?.sentiment === 'positive';

  return (
    <section aria-live="polite" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold">Penilaian pelanggan</h4>
        <span className="inline-flex items-center gap-1 font-bold">
          <Star aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-500" /> {review.rating}/5
        </span>
      </div>
      <p className="whitespace-pre-wrap text-stone-700">{review.review_text || 'Tanpa ulasan tertulis.'}</p>
      {analysis ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full px-2.5 py-1 font-bold ${positive ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
            Sentimen {positive ? 'positif' : 'negatif'}
          </span>
          <span>Keyakinan model {Math.round(analysis.confidence * 100)}%</span>
          {analysis.needs_manual_review && <span className="font-bold text-amber-900">Perlu ditinjau manual</span>}
        </div>
      ) : review.review_text && (
        <p className="text-xs text-stone-700">Menunggu hasil analisis sentimen otomatis…</p>
      )}
    </section>
  );
}
