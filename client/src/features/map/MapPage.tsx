import { Camera, LocateFixed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { capturesApi } from '../../api/captures';
import { cardsApi } from '../../api/cards';
import { reviewsApi } from '../../api/reviews';
import { useLearnerLocation } from '../../location/LocationContext';
import { formatDate, formatDistance, plural } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import type { Capture, Card } from '../../lib/types';
import { useResource } from '../../lib/useResource';
import { Notice } from '../../ui/Notice';
import { type MapPin, WordMap } from './WordMap';

const DUE_PREVIEW = 8;

function wordsByCapture(cards: Card[]): Map<number, Card[]> {
  const grouped = new Map<number, Card[]>();
  for (const card of cards) grouped.set(card.captureId, [...(grouped.get(card.captureId) ?? []), card]);
  return grouped;
}

function toPins(captures: Capture[], cards: Card[], dueCaptureIds: Set<number>): MapPin[] {
  const words = wordsByCapture(cards);
  return captures
    .filter((capture): capture is Capture & { lat: number; lng: number } => capture.lat !== null && capture.lng !== null)
    .map((capture) => ({
      id: capture.id,
      lat: capture.lat,
      lng: capture.lng,
      emphasis: dueCaptureIds.has(capture.id),
      popup: (
        <div className="map-popup">
          <span className="map-popup__sign" lang="ko">
            {capture.text}
          </span>
          {capture.placeLabel && <span className="map-popup__place">{capture.placeLabel}</span>}
          <span className="map-popup__words">
            {(words.get(capture.id) ?? []).map((card) => `${card.term} ${card.meaning}`).join(' · ') || 'No words kept yet'}
          </span>
          <Link to={`/signs/${capture.id}`}>Open this sign</Link>
        </div>
      ),
    }));
}

export function MapPage() {
  const location = useLearnerLocation();
  const library = useResource(async (signal) => {
    const [{ captures }, cards] = await Promise.all([capturesApi.list(signal), cardsApi.list({}, signal)]);
    return { captures, cards };
  }, []);
  const queue = useResource((signal) => reviewsApi.queue(location.position, signal), [location.position]);

  const captures = library.data?.captures ?? [];
  const dueCards = queue.data?.cards ?? [];
  const dueCaptureIds = new Set(dueCards.map((card) => card.captureId));
  const pins = toPins(captures, library.data?.cards ?? [], dueCaptureIds);
  const isEmpty = !library.loading && captures.length === 0;

  return (
    <div className="map-page">
      <div className="map-page__map">
        <WordMap pins={pins} learner={location.position} label="Map of the signs you scanned" />
      </div>

      <aside className="map-page__panel" aria-busy={library.loading || queue.loading}>
        {library.error && <Notice tone="error">{errorMessage(library.error)}</Notice>}

        {isEmpty ? (
          <section className="map-empty">
            <h1>Start your map with one sign</h1>
            <p>
              Pick something you pass every day: a subway exit, a shop front, a notice in your building. Every word you
              keep gets a pin here, and comes back for review near where you found it.
            </p>
            <Link to="/scan" className="button button--primary button--large">
              <Camera size={18} aria-hidden="true" />
              Scan your first sign
            </Link>
          </section>
        ) : (
          <>
            <section className="due-head">
              <h1 className="numeric">
                {queue.data ? (queue.data.dueCount > 0 ? `${plural(queue.data.dueCount, 'word')} due` : 'Nothing due right now') : 'Words due'}
              </h1>
              {location.status === 'ready' ? (
                <p className="due-head__sort">Closest to you first.</p>
              ) : (
                <p className="due-head__sort">
                  {location.status === 'denied'
                    ? 'Location is blocked, so words are in due order.'
                    : 'Words are in due order.'}{' '}
                  {location.status !== 'denied' && location.status !== 'unavailable' && (
                    <button type="button" className="button button--quiet" onClick={() => void location.locate()} disabled={location.status === 'locating'}>
                      <LocateFixed size={16} aria-hidden="true" />
                      {location.status === 'locating' ? 'Finding you…' : 'Sort by distance from me'}
                    </button>
                  )}
                </p>
              )}
              {queue.data && queue.data.dueCount > 0 && (
                <Link to="/review" className="button button--primary button--large button--block">
                  Review {plural(queue.data.dueCount, 'word')}
                </Link>
              )}
            </section>

            {queue.error && <Notice tone="error">{errorMessage(queue.error)}</Notice>}

            {dueCards.length > 0 && (
              <section aria-label="Due words">
                <ul className="due-list">
                  {dueCards.slice(0, DUE_PREVIEW).map((card) => (
                    <li key={card.id} className="due-list__item">
                      <span className="due-list__term hangul" lang="ko">
                        {card.term}
                      </span>
                      <span className="due-list__place">{card.place.label ?? card.place.signText}</span>
                      {card.distanceMetres !== null && <span className="due-list__distance numeric">{formatDistance(card.distanceMetres)}</span>}
                    </li>
                  ))}
                </ul>
                {dueCards.length > DUE_PREVIEW && <p className="due-list__more">and {dueCards.length - DUE_PREVIEW} more in the review.</p>}
              </section>
            )}

            {captures.length > 0 && (
              <section className="recent">
                <h2>Recently scanned</h2>
                <ul className="recent-list">
                  {captures.slice(0, 5).map((capture) => (
                    <li key={capture.id}>
                      <Link to={`/signs/${capture.id}`}>
                        <span className="recent-list__sign" lang="ko">
                          {capture.text}
                        </span>
                        <span className="recent-list__meta">
                          {[capture.placeLabel, formatDate(capture.createdAt)].filter(Boolean).join(' · ')}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
