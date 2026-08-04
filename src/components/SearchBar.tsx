import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { useActions } from '../actions';
import { useMapController } from '../mapContext';
import { geocode } from '../services/nominatim';
import type { PlaceDetails } from '../types';

export function SearchBar() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceDetails[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const abortRef = useRef<AbortController>(undefined);

  const panel = useStore((s) => s.panel);
  const setPanel = useStore((s) => s.setPanel);
  const actions = useActions();
  const controller = useMapController();

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setError(undefined);
      return;
    }

    // Nominatim asks for at most one request per second; debounce generously.
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      abortRef.current = new AbortController();
      setBusy(true);
      setError(undefined);
      try {
        const bounds = controller?.map.getBounds();
        const viewbox = bounds
          ? `${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()},${bounds.getSouth()}`
          : undefined;
        const found = await geocode(trimmed, abortRef.current.signal, viewbox);
        setResults(found);
        setOpen(true);
        if (!found.length) setError('Nothing matched that search');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [query, controller]);

  const choose = (place: PlaceDetails) => {
    actions.selectPlace(place);
    setOpen(false);
    setQuery(place.name);
  };

  return (
    <div className="search">
      <div className="search__bar">
        <span className="search__glyph" aria-hidden="true">
          🔍
        </span>
        <input
          className="search__input"
          value={query}
          placeholder="Search places, addresses, landmarks"
          aria-label="Search for a place"
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) choose(results[0]);
            if (e.key === 'Escape') setOpen(false);
          }}
        />
        {query && (
          <button
            className="search__icon-button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
            }}
          >
            ✕
          </button>
        )}
        <div className="search__divider" />
        <button
          className={`search__icon-button ${panel === 'directions' ? 'is-active' : ''}`}
          aria-label="Directions"
          title="Directions"
          onClick={() => setPanel(panel === 'directions' ? 'layers' : 'directions')}
        >
          ↱
        </button>
      </div>

      {busy && <div className="search__hint">Searching…</div>}

      {open && results.length > 0 && (
        <ul className="search__results">
          {results.map((place) => (
            <li key={place.id}>
              <button className="search__result" onClick={() => choose(place)}>
                <span className="search__result-icon" aria-hidden="true">
                  {place.icon}
                </span>
                <span className="search__result-text">
                  <strong>{place.name}</strong>
                  <span>{place.subtitle}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && !busy && query.trim().length >= 3 && <div className="search__hint">{error}</div>}
    </div>
  );
}
