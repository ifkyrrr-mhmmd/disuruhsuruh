import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { SAMARINDA_PRESETS } from '../../utils/geo';
import { searchLocationsInSamarinda } from '../../services/geocoding.service';
import { useDebounce } from '../../hooks/useDebounce';

export default function MapSearchBox({
  isCleaningService,
  activePinTarget,
  onSelectLocation,
  searchPlaceholder,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const debouncedQuery = useDebounce(query.trim(), 400);

  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (debouncedQuery.length < 3) {
      setResults([]);
      setIsSearching(false);
      return undefined;
    }

    const search = async () => {
      setIsSearching(true);
      const found = await searchLocationsInSamarinda(debouncedQuery);
      if (!cancelled) {
        setResults(found);
        setIsSearching(false);
        setIsOpen(true);
      }
    };
    search();

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const handleChoose = (item) => {
    setQuery('');
    setIsOpen(false);
    onSelectLocation(item.lat, item.lng, item.name);
  };

  return (
    <div className="space-y-3">
      <div ref={containerRef} className="relative z-30">
        <div className="relative">
          <input
            type="text"
            aria-label={searchPlaceholder}
            placeholder={
              searchPlaceholder || (isCleaningService
                ? 'Cari alamat rumah, kos, atau lokasi tandon di Samarinda...'
                : `Cari jalan atau lokasi di Samarinda untuk Titik ${
                    activePinTarget === 'pickup' ? 'A (Jemput)' : 'B (Tujuan)'
                  }...`)
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => results.length > 0 && setIsOpen(true)}
            className="w-full text-xs sm:text-sm bg-white border border-stone-300 rounded-xl py-2.5 pl-9 pr-9 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-stone-400 font-medium"
          />
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          {isSearching ? (
            <Loader2 className="w-4 h-4 text-brand-600 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
              }}
              aria-label="Hapus pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-stone-400 hover:text-charcoal-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        {isOpen && results.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-stone-200 rounded-xl shadow-xl max-h-56 overflow-y-auto divide-y divide-stone-100">
            {results.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => handleChoose(item)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-brand-50 flex items-start gap-2.5 text-xs transition"
              >
                <MapPin className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-charcoal-900 truncate">{item.name}</p>
                  <p className="text-[10px] text-stone-400 truncate">{item.fullAddress}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
          Titik Populer Samarinda:
        </span>
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {SAMARINDA_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onSelectLocation(preset.lat, preset.lng, preset.name)}
              className="whitespace-nowrap text-xs bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium px-2.5 py-1.5 rounded-lg border border-stone-200 shrink-0 transition"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
