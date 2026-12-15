import React, { useState } from 'react';
import { Star } from 'lucide-react';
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
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {data && (
          <aside className="lg:col-start-2 lg:row-start-1">
            <section
              aria-label="Ringkasan penilaian"
              aria-live="polite"
              className="flex min-h-[114px] w-full items-center gap-4 rounded-2xl border border-stone-200 bg-white px-4 py-3"
            >
              {data && (
                <>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1.5 text-2xl font-bold">
                      <Star size={20} fill="#fbb654" stroke="#cf7510" />
                      {data.total ? data.average.toLocaleString('id-ID', { minimumFractionDigits: 1 }) : '�'}
                      <small>/ 5</small>
                    </div>
                    <p className="mt-1 text-xs text-stone-600">{data.total} penilaian</p>
                  </div>
                  <div className="flex-1 space-y-0.5">
                    {levels.map((level) => {
                      const count = data.stars?.[level] || 0;
                      return (
                        <div key={level} className="flex items-center gap-2 text-xs tabular-nums">
                          <span>
                            {level}
                            <span className="sr-only"> bintang</span>
                          </span>
                          <div className="ds-track flex-1">
                            <div style={{ width: (100 * count) / (data.total || 1) + '%' }} />
                          </div>
                          <span className="min-w-4 text-right">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </aside>
        )}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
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
      </div>
    </div>
  );
}
