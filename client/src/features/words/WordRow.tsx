import { type FormEvent, useState } from 'react';
import { cardsApi } from '../../api/cards';
import { formatInterval } from '../../lib/format';
import { ApiError, errorMessage, type FieldErrors } from '../../lib/http';
import type { Card } from '../../lib/types';

const DAY_MS = 24 * 60 * 60 * 1000;

function dueLabel(card: Card): { text: string; due: boolean } {
  const waitDays = (Date.parse(card.dueAt) - Date.now()) / DAY_MS;
  if (waitDays <= 0) return { text: card.repetitions === 0 ? 'New, due now' : 'Due now', due: true };
  return { text: `Review in ${formatInterval(waitDays)}`, due: false };
}

interface WordRowProps {
  card: Card;
  onUpdated(card: Card): void;
  onDeleted(): void;
}

export function WordRow({ card, onUpdated, onDeleted }: WordRowProps) {
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm-delete'>('view');
  const [term, setTerm] = useState(card.term);
  const [meaning, setMeaning] = useState(card.meaning);
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const due = dueLabel(card);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      onUpdated(await cardsApi.update(card.id, { term, meaning }));
      setMode('view');
    } catch (caught) {
      if (caught instanceof ApiError) setFields(caught.fields);
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await cardsApi.remove(card.id);
      onDeleted();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  if (mode === 'edit') {
    return (
      <li className="word-item">
        <form className="word-item__edit" onSubmit={save}>
          <label className="visually-hidden" htmlFor={`term-${card.id}`}>
            Korean word
          </label>
          <input id={`term-${card.id}`} className="input input--hangul" lang="ko" value={term} maxLength={40} aria-invalid={fields.term ? true : undefined} onChange={(event) => setTerm(event.target.value)} />
          <label className="visually-hidden" htmlFor={`meaning-${card.id}`}>
            Meaning
          </label>
          <input id={`meaning-${card.id}`} className="input" value={meaning} maxLength={120} aria-invalid={fields.meaning ? true : undefined} onChange={(event) => setMeaning(event.target.value)} />
          <button type="submit" className="button button--primary" disabled={busy}>
            Save
          </button>
          <button type="button" className="button" onClick={() => setMode('view')}>
            Cancel
          </button>
        </form>
        {error && <p className="field__error">{error}</p>}
      </li>
    );
  }

  return (
    <li className="word-item">
      <span className="word-item__term hangul" lang="ko">
        {card.term}
      </span>
      <span className="word-item__meaning">{card.meaning}</span>
      <span className={due.due ? 'word-item__due word-item__due--now' : 'word-item__due'}>{due.text}</span>
      <span className="word-item__actions">
        {mode === 'confirm-delete' ? (
          <>
            <button type="button" className="button button--danger" onClick={remove} disabled={busy}>
              Remove {card.term}
            </button>
            <button type="button" className="button" onClick={() => setMode('view')}>
              Keep
            </button>
          </>
        ) : (
          <>
            <button type="button" className="button button--quiet" onClick={() => setMode('edit')}>
              Edit
            </button>
            <button type="button" className="button button--quiet" onClick={() => setMode('confirm-delete')}>
              Remove
            </button>
          </>
        )}
      </span>
      {error && <p className="field__error">{error}</p>}
    </li>
  );
}
