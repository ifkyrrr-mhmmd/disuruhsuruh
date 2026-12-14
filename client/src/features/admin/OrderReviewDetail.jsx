import React, { useState } from 'react';
import api from '../../lib/api';
import { Star } from 'lucide-react';

export default function OrderReviewDetail({ review, orderId, onAnalyzed }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function analyze() {
    setBusy(true);
    setError(false);
    try {
      await api.post(`/admin/orders/${orderId}/review/analyze`, {}, { portal: 'admin', timeout: 65000 });
      onAnalyzed();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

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
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere] text-stone-700">{review.review_text || 'Tanpa ulasan tertulis.'}</p>
      {analysis ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full px-2.5 py-1 font-bold ${positive ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
            Sentimen {positive ? 'positif' : 'negatif'}
          </span>
          <span>Keyakinan model {Math.round(analysis.confidence * 100)}%</span>
          {analysis.needs_manual_review && <span className="font-bold text-amber-900">Perlu ditinjau manual</span>}
        </div>
      ) : review.review_text && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p role="status">{busy ? 'Menganalisis ulasan…' : error
            ? 'Analisis belum berhasil. Ulasan tetap tersimpan.'
            : 'Hasil analisis belum tersedia.'}</p>
          <button type="button" disabled={busy} onClick={analyze}
            className="min-h-11 rounded-xl border bg-white px-3 font-bold text-stone-800 disabled:opacity-60">
            Coba analisis lagi
          </button>
        </div>
      )}
    </section>
  );
}
