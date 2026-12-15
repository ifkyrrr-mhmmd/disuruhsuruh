import React, { useState } from 'react';
import { ChevronDown, Star } from 'lucide-react';
import { Choice, Filters, SearchBox, dateParams, services, useReport } from './Controls';

const kinds = { all: 'Semua', positive: 'Positif', negative: 'Negatif', stars: 'Hanya bintang' };
const levels = [5, 4, 3, 2, 1];

export default function ReviewsPage({ onDetail }) {
  const [fields, set] = useState({ page: 1, sort: 'newest' });
  const { q, kind, rating, mitra, page, sort, service } = fields;
  const range = dateParams(fields);
  const { data, fallback } = useReport('reviews', { ...range, service, q, kind, rating, mitra, page, sort });
  const change = (key, value) => set((f) => ({ ...f, page: 1, [key]: value }));
  const [partners, save] = useState([]);
  React.useEffect(() => {
    if (data) save(data.partners);
  }, [data]);
  return (
    <div className="space-y-5">
      <div className="ds-title">
        <h1>Penilaian Pelanggan</h1>
        <div className="min-h-11 text-sm" aria-live="polite">
          {data && !data.total && <span className="leading-[44px]">0 penilaian</span>}
          {data && data.total > 0 && (
            <details className="group relative">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border bg-white px-3 font-semibold hover:bg-stone-50 [&::-webkit-details-marker]:hidden">
                <Star size={17} fill="#fbb654" stroke="#cf7510" />
                {data.average.toLocaleString('id-ID', { minimumFractionDigits: 1 })}/5
                <span className="border-l pl-2">{data.total} penilaian</span>
                <ChevronDown size={16} className="group-open:rotate-180" />
              </summary>
              <div className="pt-1 pb-2">
                {levels.map((n) => (
                  <div className="ds-row" key={n}>
                    {n}
                    <div className="ds-track flex-1">
                      <div style={{ width: (100 * (data.stars[n] || 0)) / data.total + '%' }} />
                    </div>
                    {data.stars[n] || 0}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>
      <Filters fields={fields} change={change}>
        <Choice
          label="Mitra"
          value={mitra}
          onChange={(v) => change('mitra', v)}
          options={{ all: 'Semua mitra', ...Object.fromEntries(partners.map((m) => [m.id, m.name])) }}
        />
        <Choice
          label="Rating"
          value={rating}
          onChange={(v) => change('rating', v)}
          options={{ all: 'Semua rating', ...Object.fromEntries(levels.map((n) => [n, n + ' bintang'])) }}
        />
      </Filters>
      <div className="ds-tools">
        <SearchBox label="Cari resi atau ulasan" value={q || ''} change={(v) => change('q', v)} />
        <Choice
          label="Urutan"
          value={sort}
          options={{ newest: 'Terbaru', oldest: 'Terlama' }}
          onChange={(v) => change('sort', v)}
        />
      </div>
      <div className="ds-pills">
        {Object.entries(kinds).map(([k, label]) => (
          <button
            key={k}
            aria-pressed={(kind || 'all') === k}
            onClick={() => change('kind', k === 'all' ? '' : k)}
          >
            {label}
          </button>
        ))}
      </div>
      {range.from > range.to ? (
        <p role="alert">Periksa urutan tanggal.</p>
      ) : !data ? (
        fallback
      ) : !data.total ? (
        <div className="ds-panel">Belum ada penilaian untuk filter ini.</div>
      ) : (
        <section className="ds-panel divide-y !py-0">
          {data.items.map((item) => (
            <article className="space-y-3 py-5 text-sm [overflow-wrap:anywhere]" key={item.id}>
              <div className="ds-title">
                <strong>{services[item.service_type] || item.service_type}</strong>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {item.kind && (
                    <span
                      className={
                        item.kind === 'positive'
                          ? 'text-emerald-700'
                          : item.kind === 'negative'
                            ? 'text-red-700'
                            : 'text-stone-500'
                      }
                    >
                      {kinds[item.kind]}
                    </span>
                  )}
                  <Star size={15} fill="#fbb654" stroke="#cf7510" />
                  {item.rating}/5
                </div>
              </div>
              {item.comment && <p className="whitespace-pre-line">{item.comment}</p>}
              <div className="ds-title">
                <small>
                  {item.partner || 'Mitra belum tercatat'} ·{' '}
                  {new Date(item.created_at).toLocaleDateString('id-ID', {
                    timeZone: 'Asia/Makassar',
                    dateStyle: 'medium',
                  })}
                </small>
                <button
                  className="ds-btn"
                  onClick={() => onDetail(item)}
                  aria-label={'Rincian ' + item.nano_id}
                >
                  {item.nano_id}
                </button>
              </div>
            </article>
          ))}
          {data.total > 10 && (
            <nav className="ds-title py-3">
              <button className="ds-btn" disabled={page <= 1} onClick={() => change('page', page - 1)}>
                Sebelumnya
              </button>
              <small>
                {page} / {Math.ceil(data.total / 10)}
              </small>
              <button
                className="ds-btn"
                disabled={page * 10 >= data.total}
                onClick={() => change('page', page + 1)}
              >
                Berikutnya
              </button>
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
