import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { capturesApi } from '../../api/captures';
import { cardsApi } from '../../api/cards';
import { useDueCount } from '../../app/DueCountContext';
import { formatDate, plural } from '../../lib/format';
import { ApiError, errorMessage, type FieldErrors } from '../../lib/http';
import type { Capture, Card, Coordinates } from '../../lib/types';
import { useResource } from '../../lib/useResource';
import { InputField, TextAreaField } from '../../ui/Field';
import { Notice } from '../../ui/Notice';
import { SignPhoto } from '../../ui/SignPhoto';
import { SignPlate } from '../../ui/SignPlate';
import { PlacePicker } from '../map/PlacePicker';
import { PlaceSearch } from '../map/PlaceSearch';
import { usePlaceLabel } from '../map/usePlaceLabel';
import { WordMap } from '../map/WordMap';
import type { SavedState } from '../scan/ScanPage';
import { WordRow } from './WordRow';
import './words.css';

function EditSignForm({ capture, onSaved, onCancel }: { capture: Capture; onSaved(capture: Capture): void; onCancel(): void }) {
  const [text, setText] = useState(capture.text);
  const [place, setPlace] = useState<Coordinates | undefined>(
    capture.lat !== null && capture.lng !== null ? { lat: capture.lat, lng: capture.lng } : undefined,
  );
  const placeName = usePlaceLabel(capture.placeLabel ?? '', place);
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      onSaved(await capturesApi.update(capture.id, { text, placeLabel: placeName.label, ...(place ?? {}) }));
    } catch (caught) {
      if (caught instanceof ApiError) setFields(caught.fields);
      setError(errorMessage(caught));
      setSaving(false);
    }
  };

  return (
    <form className="sign-edit" onSubmit={submit}>
      {error && <Notice tone="error">{error}</Notice>}
      <TextAreaField label="Sign text" lang="ko" value={text} maxLength={500} onChange={(event) => setText(event.target.value)} error={fields.text} />
      <InputField
        label="Place name"
        value={placeName.label}
        hint={placeName.hint}
        maxLength={80}
        onChange={(event) => placeName.type(event.target.value)}
        error={fields.placeLabel}
      />
      <PlaceSearch
        near={place}
        onPick={(found) => {
          const at = { lat: found.lat, lng: found.lng };
          placeName.suggest(found.name, at);
          setPlace(at);
        }}
      />
      <div className="field">
        <span className="field__label">Pin (tap the map to move it)</span>
        <PlacePicker value={place} onChange={setPlace} />
      </div>
      <div className="sign-edit__actions">
        <button type="submit" className="button button--primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddWordForm({ captureId, onAdded }: { captureId: number; onAdded(card: Card): void }) {
  const [term, setTerm] = useState('');
  const [meaning, setMeaning] = useState('');
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(undefined);
    setFields({});
    try {
      onAdded(await cardsApi.create({ captureId, term, meaning }));
      setTerm('');
      setMeaning('');
    } catch (caught) {
      if (caught instanceof ApiError) setFields(caught.fields);
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="add-word" onSubmit={submit}>
      <h3>Add a word from this sign</h3>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="add-word__fields">
        <InputField label="Korean" lang="ko" hangul value={term} maxLength={40} onChange={(event) => setTerm(event.target.value)} error={fields.term} />
        <InputField label="Meaning" value={meaning} maxLength={120} onChange={(event) => setMeaning(event.target.value)} error={fields.meaning} />
        <button type="submit" className="button" disabled={saving || !term.trim() || !meaning.trim()}>
          {saving ? 'Adding…' : 'Add word'}
        </button>
      </div>
    </form>
  );
}

export function SignPage() {
  const { id } = useParams();
  const captureId = Number(id);
  const navigate = useNavigate();
  const { state } = useLocation();
  const saved = state as SavedState | null;
  const { refresh: refreshDueCount } = useDueCount();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();

  const sign = useResource(async (signal) => {
    const [capture, cards] = await Promise.all([capturesApi.get(captureId, signal), cardsApi.list({ captureId }, signal)]);
    return { capture, cards };
  }, [captureId]);

  const setCards = (update: (cards: Card[]) => Card[]) => {
    sign.setData((current) => current && { ...current, cards: update(current.cards) });
    refreshDueCount();
  };

  const deleteSign = async () => {
    try {
      await capturesApi.remove(captureId);
      refreshDueCount();
      navigate('/words', { replace: true });
    } catch (caught) {
      setDeleteError(errorMessage(caught));
    }
  };

  if (sign.error) {
    return (
      <div className="page">
        <Link to="/words" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          All signs
        </Link>
        <Notice tone="error">{errorMessage(sign.error)}</Notice>
      </div>
    );
  }

  if (!sign.data) {
    return (
      <div className="page" aria-busy="true">
        <div className="skeleton skeleton--block" />
      </div>
    );
  }

  const { capture, cards } = sign.data;
  const hasPin = capture.lat !== null && capture.lng !== null;

  return (
    <div className="page sign-page">
      <Link to="/words" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        All signs
      </Link>

      {saved && (
        <Notice tone="success">
          Saved {plural(saved.saved, 'word')}.
          {saved.skipped.length > 0 && ` Skipped ${saved.skipped.join(', ')}: already in your words from another sign.`}
        </Notice>
      )}

      <section className="sign-hero">
        <div className="sign-hero__text">
          <h1 className="visually-hidden">{capture.text}</h1>
          <div className={capture.text.length > 14 ? 'sign-hero__plate sign-hero__plate--long' : 'sign-hero__plate'}>
            <SignPlate sub={capture.placeLabel ?? undefined}>{capture.text}</SignPlate>
          </div>
          <p className="sign-hero__meta">Scanned {formatDate(capture.createdAt)}</p>
          {!editing && (
            <button type="button" className="button" onClick={() => setEditing(true)}>
              <Pencil size={16} aria-hidden="true" />
              Edit sign
            </button>
          )}
        </div>
        {capture.hasImage && (
          <SignPhoto src={capturesApi.imageUrl(capture.id)} alt={`Photo of the sign reading ${capture.text}`} highlight={capture.highlight} />
        )}
      </section>

      {editing ? (
        <EditSignForm
          capture={capture}
          onCancel={() => setEditing(false)}
          onSaved={(updated) => {
            sign.setData((current) => current && { ...current, capture: updated });
            setEditing(false);
          }}
        />
      ) : (
        hasPin && (
          <div className="sign-map">
            <WordMap
              label={`Where you found ${capture.text}`}
              pins={[{ id: capture.id, lat: capture.lat!, lng: capture.lng!, popup: capture.placeLabel ?? 'You found this sign here.' }]}
            />
          </div>
        )
      )}

      <section className="sign-words" aria-labelledby="sign-words-title">
        <h2 id="sign-words-title">
          {cards.length > 0 ? `${plural(cards.length, 'word')} from this sign` : 'No words kept from this sign'}
        </h2>
        <ul className="word-list">
          {cards.map((card) => (
            <WordRow
              key={card.id}
              card={card}
              onUpdated={(updated) => setCards((list) => list.map((item) => (item.id === updated.id ? updated : item)))}
              onDeleted={() => setCards((list) => list.filter((item) => item.id !== card.id))}
            />
          ))}
        </ul>
        <AddWordForm captureId={capture.id} onAdded={(card) => setCards((list) => [...list, card])} />
      </section>

      <section className="sign-danger">
        {deleteError && <Notice tone="error">{deleteError}</Notice>}
        {confirmingDelete ? (
          <div className="sign-danger__confirm">
            <p>Delete this sign{cards.length > 0 ? ` and its ${plural(cards.length, 'word')}` : ''}? This cannot be undone.</p>
            <button type="button" className="button button--danger" onClick={deleteSign}>
              Delete permanently
            </button>
            <button type="button" className="button" onClick={() => setConfirmingDelete(false)}>
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" className="button button--quiet sign-danger__trigger" onClick={() => setConfirmingDelete(true)}>
            <Trash2 size={16} aria-hidden="true" />
            Delete this sign
          </button>
        )}
      </section>
    </div>
  );
}
