import { LocateFixed } from 'lucide-react';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { capturesApi } from '../../api/captures';
import { reviewsApi } from '../../api/reviews';
import { useDueCount } from '../../app/DueCountContext';
import { useLearnerLocation } from '../../location/LocationContext';
import { formatDistance, formatInterval, plural } from '../../lib/format';
import { errorMessage } from '../../lib/http';
import type { Grade, QueuedCard } from '../../lib/types';
import { useResource } from '../../lib/useResource';
import { Notice } from '../../ui/Notice';
import { SignPhoto } from '../../ui/SignPhoto';
import { SignPlate } from '../../ui/SignPlate';
import './review.css';

const GRADE_BUTTONS: { grade: Grade; label: string; key: string; className: string }[] = [
  { grade: 'again', label: 'Again', key: '1', className: 'grade grade--again' },
  { grade: 'hard', label: 'Hard', key: '2', className: 'grade' },
  { grade: 'good', label: 'Good', key: '3', className: 'grade grade--good' },
  { grade: 'easy', label: 'Easy', key: '4', className: 'grade' },
];

/** The sign text with every occurrence of the word marked, built as text nodes (no HTML strings). */
function SignContext({ text, term }: { text: string; term: string }) {
  const parts = text.split(term);
  return (
    <p className="review__context" lang="ko">
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part}
          {index < parts.length - 1 && <mark>{term}</mark>}
        </Fragment>
      ))}
    </p>
  );
}

export function ReviewPage() {
  const location = useLearnerLocation();
  const { refresh: refreshDueCount } = useDueCount();
  const [session, setSession] = useState<QueuedCard[]>();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState<string>();

  const queue = useResource((signal) => reviewsApi.queue(location.position, signal), [location.position]);

  useEffect(() => {
    if (queue.data && (session === undefined || index === 0)) {
      setSession(queue.data.cards);
      setIndex(0);
      setRevealed(false);
    }
    // Only take a fresh queue before the learner has started grading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue.data]);

  const card = session?.[index];

  const grade = useCallback(
    async (chosen: Grade) => {
      if (!card || grading) return;
      setGrading(true);
      setError(undefined);
      try {
        await reviewsApi.record(card.id, chosen, location.position);
        setIndex((value) => value + 1);
        setRevealed(false);
        refreshDueCount();
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setGrading(false);
      }
    },
    [card, grading, location.position, refreshDueCount],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!card || event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey) return;
      if (!revealed && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault();
        setRevealed(true);
        return;
      }
      const button = GRADE_BUTTONS.find((item) => item.key === event.key);
      if (revealed && button) void grade(button.grade);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, revealed, grade]);

  if (queue.error) {
    return (
      <div className="page review">
        <Notice tone="error">{errorMessage(queue.error)}</Notice>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="page review" aria-busy="true">
        <div className="skeleton review__plate-skeleton" />
      </div>
    );
  }

  if (session.length === 0) {
    return (
      <div className="page review review--finished">
        <h1>Nothing to review right now</h1>
        <p>Words come back when they are due. Scan another sign to add new ones.</p>
        <div className="review__finish-actions">
          <Link to="/scan" className="button button--primary">
            Scan a sign
          </Link>
          <Link to="/" className="button">
            Back to the map
          </Link>
        </div>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="page review review--finished">
        <h1>Done for now</h1>
        <p>You reviewed {plural(session.length, 'word')}. Each one is scheduled to come back just before you would forget it.</p>
        <div className="review__finish-actions">
          <Link to="/" className="button button--primary">
            Back to the map
          </Link>
          <Link to="/scan" className="button">
            Scan another sign
          </Link>
        </div>
      </div>
    );
  }

  const distance = formatDistance(card.distanceMetres);

  return (
    <div className="page review">
      <div className="review__progress">
        <span className="numeric">
          {index + 1} of {session.length}
        </span>
        <progress value={index} max={session.length} aria-label="Review progress" />
        {location.status !== 'ready' && location.status !== 'denied' && location.status !== 'unavailable' && index === 0 && !revealed && (
          <button type="button" className="button button--quiet" onClick={() => void location.locate()} disabled={location.status === 'locating'}>
            <LocateFixed size={16} aria-hidden="true" />
            {location.status === 'locating' ? 'Finding you…' : 'Start with words near me'}
          </button>
        )}
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      <section className="review__card" aria-live="polite">
        <SignPlate>{card.term}</SignPlate>
        <p className="review__where">
          Found at {card.place.label ?? 'a sign you scanned'}
          {distance && <span className="numeric"> · {distance} from you</span>}
        </p>

        {revealed ? (
          <div className="review__answer">
            <p className="review__meaning">{card.meaning}</p>
            {card.place.signText !== card.term && <SignContext text={card.place.signText} term={card.term} />}
            {card.place.hasImage && (
              <SignPhoto
                key={card.id}
                size="small"
                src={capturesApi.imageUrl(card.captureId)}
                alt={`The sign where you found ${card.term}`}
                highlight={card.place.highlight}
              />
            )}
          </div>
        ) : (
          <button type="button" className="button button--primary button--large review__reveal" onClick={() => setRevealed(true)}>
            Show the meaning
            <kbd>Space</kbd>
          </button>
        )}
      </section>

      {revealed && (
        <div className="review__grades" role="group" aria-label="How well did you remember it?">
          {GRADE_BUTTONS.map((button) => (
            <button key={button.grade} type="button" className={button.className} onClick={() => void grade(button.grade)} disabled={grading}>
              <span className="grade__label">{button.label}</span>
              <span className="grade__interval numeric">{formatInterval(card.preview[button.grade])}</span>
              <kbd>{button.key}</kbd>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
