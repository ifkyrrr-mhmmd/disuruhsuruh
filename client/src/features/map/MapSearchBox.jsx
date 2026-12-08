import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { SAMARINDA_PRESETS, isInsideSamarindaGeofence } from '../../utils/geo';
import { searchLocationsInSamarinda } from '../../services/geocoding.service';

export default function MapSearchBox({ isCleaningService, activePinTarget, onSelectLocation }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const request = useRef(null);
  const searchInput = useRef(null);
  const target = isCleaningService ? 'lokasi pengerjaan' : activePinTarget === 'pickup' ? 'titik jemput' : 'titik tujuan';

  useEffect(() => () => request.current?.abort(), []);

  const submit = async (event) => {
    event.preventDefault();
    if (query.trim().length < 3) return;

    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setResults([]);
    setStatus('loading');
    try {
      const found = await searchLocationsInSamarinda(query, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const covered = found.filter(({lat, lng}) => isInsideSamarindaGeofence(lat, lng).isInside);
      setResults(covered);
      setStatus(covered.length ? 'success' : 'empty');
    } catch {
      if (!controller.signal.aborted) setStatus('error');
    }
  };

  const choose = (lat, lng, name, restoreFocus = false) => {
    request.current?.abort();
    setQuery('');
    setResults([]);
    setStatus('idle');
    onSelectLocation(lat, lng, name);
    if (restoreFocus) searchInput.current?.focus();
  };

  return (
    <div className="space-y-3">
      <form onSubmit={submit}>
        <label htmlFor="location-search" className="mb-1.5 block text-sm font-bold text-stone-800">Cari {target}</label>
        <div className="flex gap-2">
          <input
            ref={searchInput}
            id="location-search"
            type="search"
            required
            minLength={3}
            value={query}
            placeholder="Nama jalan atau tempat"
            onChange={(event) => {
              request.current?.abort();
              setQuery(event.target.value);
              setResults([]);
              setStatus('idle');
            }}
            className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-base"
          />
          <button type="submit" disabled={status === 'loading'} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-stone-900 px-3 text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-60">
            {status === 'loading' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
            Cari
          </button>
        </div>
      </form>

      <div aria-live="polite" className="text-sm text-stone-700">
        {status === 'loading' && <p>Mencari lokasi…</p>}
        {status === 'empty' && <p>Lokasi tidak ditemukan di wilayah layanan. Coba nama lain atau pilih di peta.</p>}
        {status === 'error' && <p>Pencarian tidak bisa dimuat. Coba lagi, atau pilih di peta.</p>}
        {status === 'success' && <p>{results.length} lokasi ditemukan.</p>}
      </div>
      {results.length > 0 && (
        <ul aria-label="Hasil pencarian" className="max-h-56 divide-y divide-stone-200 overflow-y-auto rounded-xl border border-stone-200">
          {results.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => choose(item.lat, item.lng, item.name, true)} className="w-full break-words px-3 py-2 text-left hover:bg-brand-50">
                <span className="block text-sm font-bold text-stone-900">{item.name}</span>
                <span className="block text-xs text-stone-700">{item.fullAddress}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <details className="text-sm text-stone-700">
        <summary className="cursor-pointer py-2 font-semibold">Pilih lokasi populer</summary>
        <div className="mt-1 flex flex-wrap gap-2">
          {SAMARINDA_PRESETS.map(({name, lat, lng}) => (
            <button key={name} type="button" onClick={() => choose(lat, lng, name)} className="min-h-11 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-medium hover:bg-stone-100">
              {name}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
