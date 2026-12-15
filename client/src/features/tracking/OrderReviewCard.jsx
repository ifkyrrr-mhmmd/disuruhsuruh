import React, { useState } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import api from '../../lib/api';

const labels = ['Sangat kecewa', 'Kecewa', 'Cukup', 'Puas', 'Sangat puas'];

export default function OrderReviewCard({ order, onRefresh }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState('');
  const savedRating = order.rating ?? submitted;

  const submit = async (event) => {
    event.preventDefault();
    if (!rating || sending || savedRating) return;
    setSending(true);
    setError('');
    try {
      const { data } = await api.post(`/orders/${order.nano_id}/review`, {
        rating, text: /[\p{L}\p{N}]/u.test(text) ? text.trim() : null,
      });
      setSubmitted(data.data.rating);
      setText('');
    } catch (err) {
      setError(err.status === 400 ? 'Pilih 1-5 bintang dan batasi ulasan hingga 500 karakter.'
        : err.status ? err.message : 'Periksa koneksi internetmu, lalu kirim lagi.');
      if (err.status === 409) onRefresh();
    } finally {
      setSending(false);
    }
  };

  if (savedRating) {
    return (
      <div role="status" className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
        <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
        Terima kasih atas penilaianmu!
        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-amber-900">
          <Star aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-500" /> {savedRating}/5
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <fieldset className="min-w-0" disabled={sending}>
        <legend className="text-base font-bold">Bagaimana layanan kami?</legend>
        <div className="mt-1 flex flex-col items-start sm:flex-row sm:items-center sm:gap-2">
          <div className="-ml-2 flex">
            {labels.map((label, i) => (
              <label key={label} className="flex h-11 w-11 cursor-pointer items-center justify-center">
                <input type="radio" name="rating" value={i + 1} checked={rating === i + 1}
                  onChange={() => setRating(i + 1)} required className="peer sr-only"
                  aria-label={`${i + 1} bintang, ${label}`} />
                <Star aria-hidden="true" className={`h-7 w-7 rounded transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600 ${
                  i < rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300 hover:text-amber-500'
                }`} />
              </label>
            ))}
          </div>
          <span aria-live="polite" className="text-xs font-semibold text-stone-600">
            {rating ? labels[rating - 1] : 'Pilih 1-5 bintang'}
          </span>
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">
        <span className="flex justify-between gap-2">Ulasan (opsional)
          <span className="text-xs font-normal text-stone-500">{text.length}/500</span>
        </span>
        <textarea aria-label="Ulasan (opsional)" value={text} onChange={(e) => setText(e.target.value)} disabled={sending}
          maxLength={500} rows={2} placeholder="Ceritakan pengalamanmu"
          className="mt-1.5 block w-full resize-y rounded-xl border border-stone-300 p-3 font-normal focus:border-brand-600" />
        <span className="mt-2 block text-xs leading-relaxed font-normal text-stone-500">
          Admin bisa membaca ulasan yang dikirim ke layanan analisis sentimen. Hindari data pribadi.
        </span>
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:items-center sm:justify-between">
        <button type="submit" disabled={!rating || sending}
          className="rounded-xl bg-brand-600 min-h-11 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-600">
          {sending ? 'Mengirim…' : 'Kirim penilaian'}
        </button>
        <p className="text-xs text-stone-500">Satu penilaian per pesanan.</p>
      </div>
    </form>
  );
}
