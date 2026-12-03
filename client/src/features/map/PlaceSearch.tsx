import { MapPin, Search } from 'lucide-react';
import { type KeyboardEvent, useId, useState } from 'react';
import { type PlaceResult, placesApi } from '../../api/places';
import { errorMessage } from '../../lib/http';
import type { Coordinates } from '../../lib/types';

interface PlaceSearchProps {
  /** Results near here are preferred. */
  near: Coordinates | undefined;
  onPick(place: PlaceResult): void;
}

/**
 * Search box for the pin. Searches run on Enter or the button, not on every keystroke,
 * which keeps within OpenStreetMap's fair-use limits. Not a <form>, so it can sit
 * inside other forms (like the sign editor).
 */
export function PlaceSearch({ near, onPick }: PlaceSearchProps) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>();
  const [searchedFor, setSearchedFor] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string>();

  const search = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || searching) return;
    setSearching(true);
    setError(undefined);
    try {
      setResults(await placesApi.search(trimmed, near));
      setSearchedFor(trimmed);
    } catch (caught) {
      setError(errorMessage(caught));
      setResults(undefined);
    } finally {
      setSearching(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void search();
    }
  };

  const pick = (place: PlaceResult) => {
    onPick(place);
    setResults(undefined);
    setQuery('');
  };

  return (
    <div className="place-search">
      <label className="field__label" htmlFor={id}>
        Search for the place
      </label>
      <div className="place-search__bar">
        <input
          id={id}
          className="input"
          type="search"
          placeholder="공릉역, Myeongdong, a café name…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button type="button" className="button" onClick={() => void search()} disabled={searching || query.trim().length < 2}>
          <Search size={16} aria-hidden="true" />
          {searching ? 'Searching…' : 'Search'}
        </button>
      </div>

      {error && (
        <p className="field__error" id={`${id}-error`}>
          {error}
        </p>
      )}

      {results && results.length === 0 && (
        <p className="field__hint">
          Nothing found for “{searchedFor}”. Try the station or building name, in Korean if you know it.
        </p>
      )}

      {results && results.length > 0 && (
        <ul className="place-search__results" aria-label="Search results">
          {results.map((place) => (
            <li key={`${place.lat},${place.lng}`}>
              <button type="button" className="place-result" onClick={() => pick(place)}>
                <MapPin size={16} aria-hidden="true" />
                <span className="place-result__text">
                  <span className="place-result__name">{place.name}</span>
                  <span className="place-result__detail">{place.detail}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
