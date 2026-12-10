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
  selectedAddress = '',
  selectionKey,
  showPresets = true,
  isResolvingAddress = false,
}) {
  const [query, setQuery] = useState(null);
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const debouncedQuery = useDebounce(query?.trim() || '', 400);
  const displayedValue = query ?? selectedAddress;
  const isEditing = query !== null;

  useEffect(() => {
    setQuery(null);
    setResults([]);
    setIsOpen(false);
  }, [selectionKey]);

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
    if (!isEditing || debouncedQuery.length < 3) {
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
  }, [debouncedQuery, isEditing]);

  const handleChoose = (item) => {
    setQuery(null);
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
              (isResolvingAddress ? 'Mencari alamat pin…' : searchPlaceholder) || (isCleaningService
                ? 'Cari alamat rumah, kos, atau lokasi tandon di Samarinda...'
                : `Cari jalan atau lokasi di Samarinda untuk Titik ${
                    activePinTarget === 'pickup' ? 'A (Jemput)' : 'B (Tujuan)'
                  }...`)
            }
            value={displayedValue}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault();
            }}
            onFocus={() => results.length > 0 && setIsOpen(true)}
            className="min-h-11 w-full text-base sm:text-sm bg-white border border-stone-300 rounded-xl py-2.5 pl-9 pr-11 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-stone-400 font-medium"
          />
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          {isSearching ? (
            <Loader2 className="w-4 h-4 text-brand-600 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
          ) : displayedValue ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
              }}
              aria-label="Hapus pencarian"
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-stone-400 hover:text-charcoal-900"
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

      {showPresets && <div className="min-w-0 space-y-1.5">
        <span className="text-xs font-semibold text-stone-600">
          Titik populer Samarinda
        </span>
        <div aria-label="Titik populer Samarinda" role="group" className="flex max-w-full snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain p-1">
          {SAMARINDA_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onSelectLocation(preset.lat, preset.lng, preset.name)}
              className="min-h-11 shrink-0 snap-start whitespace-nowrap rounded-lg border border-stone-200 bg-stone-100 px-3 text-xs font-medium text-stone-700 hover:bg-stone-200 focus-visible:ring-2 focus-visible:ring-brand-700"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>}
    </div>
  );
}
