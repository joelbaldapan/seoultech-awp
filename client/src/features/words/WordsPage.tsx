import { Camera, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { capturesApi } from '../../api/captures';
import { cardsApi } from '../../api/cards';
import { formatDate, plural } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import type { Capture, Card } from '../../lib/types';
import { useResource } from '../../lib/useResource';
import { Notice } from '../../ui/Notice';
import { SignPlate } from '../../ui/SignPlate';
import './words.css';

interface SignEntry {
  capture: Capture;
  cards: Card[];
}

function matches(entry: SignEntry, query: string): boolean {
  const haystack = [entry.capture.text, entry.capture.placeLabel ?? '', ...entry.cards.flatMap((card) => [card.term, card.meaning])]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query.toLowerCase());
}

export function WordsPage() {
  const [query, setQuery] = useState('');
  const library = useResource(async (signal) => {
    const [{ captures }, cards] = await Promise.all([capturesApi.list(signal), cardsApi.list({}, signal)]);
    return { captures, cards };
  }, []);

  const entries = useMemo<SignEntry[]>(() => {
    if (!library.data) return [];
    return library.data.captures.map((capture) => ({
      capture,
      cards: library.data!.cards.filter((card) => card.captureId === capture.id),
    }));
  }, [library.data]);

  const visible = query.trim() ? entries.filter((entry) => matches(entry, query.trim())) : entries;
  const wordCount = library.data?.cards.length ?? 0;

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1>Your signs</h1>
          {library.data && (
            <p className="page__lede numeric">
              {plural(entries.length, 'sign')} · {plural(wordCount, 'word')}
            </p>
          )}
        </div>
        {entries.length > 0 && (
          <div className="words-search">
            <Search size={18} aria-hidden="true" />
            <label className="visually-hidden" htmlFor="word-search">
              Search your signs and words
            </label>
            <input
              id="word-search"
              className="input"
              type="search"
              placeholder="Search Korean, English or a place"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        )}
      </header>

      {library.error && <Notice tone="error">{errorMessage(library.error)}</Notice>}

      {library.loading && (
        <div className="sign-list" aria-busy="true" aria-label="Loading your signs">
          {[0, 1, 2].map((index) => (
            <div key={index} className="skeleton skeleton--block" />
          ))}
        </div>
      )}

      {!library.loading && entries.length === 0 && !library.error && (
        <section className="words-empty">
          <h2>No signs yet</h2>
          <p>Scan a sign and the words you keep will be listed here, grouped by where you found them.</p>
          <Link to="/scan" className="button button--primary">
            <Camera size={18} aria-hidden="true" />
            Scan a sign
          </Link>
        </section>
      )}

      {!library.loading && entries.length > 0 && visible.length === 0 && (
        <p className="words-none">Nothing matches “{query}”. Try the Korean word or the place name.</p>
      )}

      <ul className="sign-list">
        {visible.map(({ capture, cards }) => (
          <li key={capture.id}>
            <Link to={`/signs/${capture.id}`} className={capture.hasImage ? 'sign-row sign-row--photo' : 'sign-row'}>
              <span className="sign-row__body">
                <SignPlate size="small">{capture.text}</SignPlate>
                <span className="sign-row__meta">{[capture.placeLabel, formatDate(capture.createdAt)].filter(Boolean).join(' · ')}</span>
                <span className="sign-row__words">
                  {cards.length > 0
                    ? cards.map((card) => (
                        <span key={card.id} className="sign-row__word">
                          <b lang="ko">{card.term}</b> {card.meaning}
                        </span>
                      ))
                    : 'No words kept'}
                </span>
              </span>
              {capture.hasImage && <img className="sign-row__photo" src={capturesApi.imageUrl(capture.id)} alt="" loading="lazy" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
