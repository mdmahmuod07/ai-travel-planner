import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Loader2, X, Check, WifiOff, Globe } from 'lucide-react';
import {
  POPULATED_FEATURE_CODES,
  CITY_QUERY_ALIASES,
  resolveSearchAlias,
  formatPlaceLabel,
  matchLocalGazetteer,
  rankAndDeduplicatePlaces,
  filterAndRankOpenMeteoResults,
  filterAndRankPhotonResults,
  filterAndRankNominatimResults
} from '../utils/geocoding';

export {
  POPULATED_FEATURE_CODES,
  CITY_QUERY_ALIASES,
  resolveSearchAlias,
  formatPlaceLabel,
  filterAndRankOpenMeteoResults,
  filterAndRankPhotonResults,
  filterAndRankNominatimResults
};

export default function CityAutocomplete({
  value,
  onChange,
  onSelectPlace,
  placeholder = 'Search any city, town, or village worldwide...',
  required = false,
  icon: Icon = MapPin,
  iconColor = 'text-sky-400',
  id
}) {
  const [inputValue, setInputValue] = useState(value || '');
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const skipNextSearchRef = useRef(false);
  const listboxId = id ? `${id}-listbox` : undefined;

  useEffect(() => {
    const incoming = value || '';
    if (incoming !== inputValue) {
      skipNextSearchRef.current = true;
      setInputValue(incoming);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Dismiss dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 300ms debounced worldwide & pan-India geocoding (Open-Meteo + Photon parallel + Nominatim fallback + curated local gazetteer)
  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    const trimmed = inputValue.trim();
    if (trimmed.length < 2) {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      setSuggestions([]);
      setIsOpen(false);
      setIsLoading(false);
      setIsOfflineFallback(false);
      return;
    }

    const localInstant = matchLocalGazetteer(trimmed);
    const localInitial = rankAndDeduplicatePlaces(localInstant, trimmed).slice(0, 8);
    if (localInitial.length > 0) {
      setSuggestions(localInitial);
      setHighlightedIndex(-1);
      setIsOpen(true);
    }

    const timer = setTimeout(async () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const timeoutId = setTimeout(() => controller.abort(), 5500);

      setIsLoading(true);
      setIsOfflineFallback(false);

      const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const aliasedQuery = resolveSearchAlias(trimmed);
      const queriesToFetch =
        aliasedQuery.toLowerCase() !== trimmed.toLowerCase()
          ? [aliasedQuery, trimmed]
          : [trimmed];

      let onlinePool = [];
      let anyOnlineSuccess = false;

      const safeJsonFetch = async (url, headers = { Accept: 'application/json' }) => {
        const res = await fetch(url, { signal: controller.signal, headers });
        if (!res.ok) return null;
        const ctype = res.headers.get('content-type') || '';
        if (!ctype.includes('json')) return null;
        return await res.json();
      };

      if (!isBrowserOffline) {
        try {
          const omTasks = queriesToFetch.map((qItem) =>
            safeJsonFetch(
              `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
                qItem
              )}&count=20&language=en&format=json`
            )
          );
          const photonTasks = queriesToFetch.slice(0, 2).map((qItem) =>
            safeJsonFetch(
              `https://photon.komoot.io/api/?q=${encodeURIComponent(qItem)}&limit=15&lang=en`
            )
          );

          const settled = await Promise.allSettled([...omTasks, ...photonTasks]);
          if (controller.signal.aborted) {
            clearTimeout(timeoutId);
            setIsLoading(false);
            return;
          }

          const rawOm = [];
          const rawPh = [];
          settled.slice(0, omTasks.length).forEach((r) => {
            if (r.status === 'fulfilled' && r.value) {
              anyOnlineSuccess = true;
              if (Array.isArray(r.value.results)) rawOm.push(...r.value.results);
            }
          });
          settled.slice(omTasks.length).forEach((r) => {
            if (r.status === 'fulfilled' && r.value) {
              anyOnlineSuccess = true;
              if (Array.isArray(r.value.features)) rawPh.push(...r.value.features);
            }
          });

          const omParsed = filterAndRankOpenMeteoResults(rawOm, trimmed);
          const phParsed = filterAndRankPhotonResults(rawPh, trimmed);
          onlinePool = [...omParsed, ...phParsed];

          // 3. Fallback: OpenStreetMap Nominatim when primary APIs return zero populated hits (e.g. tiny villages/valleys)
          if (onlinePool.length === 0) {
            try {
              const nomData = await safeJsonFetch(
                `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
                  aliasedQuery
                )}&format=jsonv2&addressdetails=1&limit=10&accept-language=en`
              );
              if (Array.isArray(nomData)) {
                anyOnlineSuccess = true;
                onlinePool = filterAndRankNominatimResults(nomData, trimmed);
              }
            } catch {
              // Ignore Nominatim fallback failures gracefully
            }
          }
        } catch (err) {
          if (err?.name === 'AbortError' && controller.signal.aborted) {
            clearTimeout(timeoutId);
            setIsLoading(false);
            return;
          }
        }
      }

      clearTimeout(timeoutId);
      if (controller.signal.aborted) {
        setIsLoading(false);
        return;
      }

      const merged = rankAndDeduplicatePlaces([...localInstant, ...onlinePool], trimmed).slice(0, 10);
      const showOffline = isBrowserOffline || (!anyOnlineSuccess && onlinePool.length === 0);

      setSuggestions(merged);
      setHighlightedIndex(-1);
      setIsOfflineFallback(showOffline);
      setIsOpen(merged.length > 0 || showOffline);
      setIsLoading(false);
    }, 300);

    return () => {
      clearTimeout(timer);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [inputValue]);

  const handleSelect = (item) => {
    skipNextSearchRef.current = true;
    const selectedText = item.primary;
    setInputValue(selectedText);
    onChange(selectedText);
    if (onSelectPlace) {
      onSelectPlace(item);
    }
    setIsOpen(false);
    setHighlightedIndex(-1);
    setSuggestions([]);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputValue(val);
    onChange(val);
    if (onSelectPlace) {
      onSelectPlace(null);
    }
    if (val.trim().length >= 2) {
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  const handleKeyDown = (e) => {
    if (!isOpen || suggestions.length === 0) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter') {
      if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
        e.preventDefault();
        handleSelect(suggestions[highlightedIndex]);
      } else {
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const handleClear = () => {
    skipNextSearchRef.current = true;
    if (abortControllerRef.current) abortControllerRef.current.abort();
    setInputValue('');
    onChange('');
    if (onSelectPlace) {
      onSelectPlace(null);
    }
    setSuggestions([]);
    setIsOpen(false);
    setHighlightedIndex(-1);
    setIsOfflineFallback(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Icon className={`w-5 h-5 ${iconColor} absolute left-3 top-3 pointer-events-none`} />

        <input
          id={id}
          type="text"
          required={required}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-controls={listboxId}
          className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2.5 pl-10 pr-9 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 transition text-sm shadow-inner"
        />

        <div className="absolute right-2.5 top-2.5 flex items-center space-x-1">
          {isLoading && <Loader2 className="w-4 h-4 text-sky-400 animate-spin" aria-label="Searching places" />}
          {inputValue && !isLoading && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear location"
              className="text-slate-500 hover:text-slate-300 p-0.5 rounded transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dropdown Suggestions */}
      {isOpen && (suggestions.length > 0 || isOfflineFallback) && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {isOfflineFallback ? (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <WifiOff className="w-3 h-3" /> Offline list
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-sky-400">
                <Globe className="w-3 h-3" /> Cities &amp; Towns
              </span>
            )}
            <span className="text-slate-500 font-normal normal-case">
              ↑↓ navigate • Enter select
            </span>
          </div>

          {suggestions.length > 0 ? (
            <ul id={listboxId} role="listbox" className="max-h-60 overflow-y-auto divide-y divide-slate-800 text-sm">
              {suggestions.map((item, idx) => {
                const isHighlighted = idx === highlightedIndex;
                const isSelected = item.primary.toLowerCase() === inputValue.toLowerCase();
                return (
                  <li
                    key={item.id || idx}
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(item);
                    }}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`px-3.5 py-2.5 cursor-pointer flex items-center justify-between transition ${
                      isHighlighted ? 'bg-sky-950/70 text-sky-200' : 'text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 overflow-hidden">
                      <MapPin className={`w-4 h-4 shrink-0 ${isHighlighted ? 'text-sky-400' : 'text-slate-500'}`} />
                      <span className="font-semibold text-slate-100 truncate">{item.primary}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0 ml-2" />}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-3.5 py-3 text-xs text-slate-400">
              No matching city in offline list. Press Enter to use &ldquo;{inputValue.trim()}&rdquo;.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
