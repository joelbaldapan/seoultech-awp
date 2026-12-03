import { Focus, ImagePlus, LocateFixed, Maximize, ScanText } from 'lucide-react';
import { type ChangeEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { capturesApi } from '../../api/captures';
import { cardsApi } from '../../api/cards';
import { dictionaryApi } from '../../api/dictionary';
import { useDueCount } from '../../app/DueCountContext';
import { useLearnerLocation } from '../../location/LocationContext';
import { plural } from '../../lib/format';
import { ApiError, errorMessage } from '../../lib/http';
import type { Coordinates, DictionaryStatus } from '../../lib/types';
import { InputField, TextAreaField } from '../../ui/Field';
import { Notice } from '../../ui/Notice';
import { PlacePicker } from '../map/PlacePicker';
import { PlaceSearch } from '../map/PlaceSearch';
import { usePlaceLabel } from '../map/usePlaceLabel';
import { CropCanvas } from './CropCanvas';
import { loadPhoto, photoForStorage, readPhotoLocation, type Rect, regionForOcr, toHighlight, wholeImage } from './imageTools';
import type { OcrEngine, OcrProgress } from './ocr/OcrEngine';
import { tesseractEngine } from './ocr/tesseractEngine';
import { newDraftKey, type WordDraft, WordPicker } from './WordPicker';
import './scan.css';

const ocrEngine: OcrEngine = tesseractEngine;

type PlaceSource = 'photo' | 'device' | 'map' | 'search';
const PLACE_SOURCE_TEXT: Record<PlaceSource, string> = {
  photo: 'Pinned from the location saved in your photo.',
  device: 'Pinned where you are now.',
  map: 'Pinned where you tapped.',
  search: 'Pinned at the place you searched for.',
};

export interface SavedState {
  saved: number;
  skipped: string[];
}

export function ScanPage() {
  const navigate = useNavigate();
  const location = useLearnerLocation();
  const { refresh: refreshDueCount } = useDueCount();

  const [photo, setPhoto] = useState<ImageBitmap>();
  const [manual, setManual] = useState(false);
  const [selection, setSelection] = useState<Rect>();
  const [highlighted, setHighlighted] = useState(false);
  const [ocr, setOcr] = useState<{ status: 'idle' | 'reading' | 'done' | 'failed'; progress?: OcrProgress }>({ status: 'idle' });
  const [text, setText] = useState('');
  const [words, setWords] = useState<WordDraft[]>();
  const [analyzing, setAnalyzing] = useState(false);
  const [dictionary, setDictionary] = useState<DictionaryStatus>();
  const [place, setPlace] = useState<Coordinates>();
  const [placeSource, setPlaceSource] = useState<PlaceSource>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [wordErrors, setWordErrors] = useState<Record<string, string>>({});

  const placeName = usePlaceLabel('', place);

  useEffect(() => {
    dictionaryApi.status().then(setDictionary).catch(() => setDictionary(undefined));
  }, []);

  const showTextStep = manual || ocr.status === 'done' || ocr.status === 'failed';
  const keptWords = (words ?? []).filter((word) => word.keep && word.term.trim() !== '');

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(undefined);
    try {
      const bitmap = await loadPhoto(file);
      setPhoto(bitmap);
      setManual(false);
      setSelection(undefined);
      setHighlighted(false);
      setOcr({ status: 'idle' });
      setText('');
      setWords(undefined);
      const fromPhoto = await readPhotoLocation(file);
      if (fromPhoto) {
        setPlace(fromPhoto);
        setPlaceSource('photo');
      } else {
        void pinCurrentLocation({ onlyIfEmpty: true });
      }
    } catch {
      setError('That file could not be opened as a photo. Try a JPEG or PNG.');
    }
  };

  const readText = async () => {
    if (!photo) return;
    setError(undefined);
    setOcr({ status: 'reading', progress: { message: 'Preparing the photo', progress: 0 } });
    try {
      const image = await regionForOcr(photo, selection ?? wholeImage(photo));
      const recognised = await ocrEngine.recognize(image, (progress) => setOcr({ status: 'reading', progress }));
      setText(recognised);
      setOcr({ status: 'done' });
      if (!recognised) setError('No text was found in that area. Box just the Korean text, or type it below.');
    } catch {
      setOcr({ status: 'failed' });
      setError('The text reader could not start. Check your connection, or type the sign text below.');
    }
  };

  const findWords = async () => {
    setError(undefined);
    setAnalyzing(true);
    try {
      const analysis = await dictionaryApi.analyze(text);
      setWords(
        analysis.words.map((word) => {
          const entry = word.entries[0];
          return {
            key: newDraftKey(),
            surface: word.surface,
            term: entry?.headword || word.lemma,
            meaning: entry?.meanings[0] ?? '',
            // Without a dictionary match, single syllables are often OCR noise; leave them unticked.
            keep: entry !== undefined || word.lemma.length > 1,
            suggestions: entry?.meanings ?? [],
            sourceId: entry?.sourceId ?? null,
          };
        }),
      );
      if (!analysis.dictionaryAvailable) setError('The dictionary is not responding, so type the meanings yourself for now.');
      if (!place) void pinCurrentLocation({ onlyIfEmpty: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAnalyzing(false);
    }
  };

  /** Pins where the learner is. With onlyIfEmpty, a pin they already chose is left alone. */
  const pinCurrentLocation = async ({ onlyIfEmpty = false } = {}) => {
    const here = location.position ?? (await location.locate());
    if (!here) return;
    setPlace((current) => (onlyIfEmpty && current ? current : here));
    setPlaceSource((current) => (onlyIfEmpty && current ? current : 'device'));
  };

  const save = async () => {
    const missing = Object.fromEntries(
      keptWords.filter((word) => word.meaning.trim() === '').map((word) => [word.key, 'Add a meaning, or untick this word.']),
    );
    setWordErrors(missing);
    if (Object.keys(missing).length > 0) {
      setError('Some words you are keeping have no meaning yet.');
      return;
    }

    setSaving(true);
    setError(undefined);
    try {
      const image = photo ? await photoForStorage(photo) : undefined;
      const highlight = photo && selection ? toHighlight(photo, selection) : undefined;
      const capture = await capturesApi.create({ text, placeLabel: placeName.label, lat: place?.lat, lng: place?.lng, image, highlight });

      const result: SavedState = { saved: 0, skipped: [] };
      for (const word of keptWords) {
        try {
          await cardsApi.create({ captureId: capture.id, term: word.term.trim(), meaning: word.meaning.trim(), sourceId: word.sourceId });
          result.saved += 1;
        } catch (caught) {
          if (caught instanceof ApiError && caught.status === 409) result.skipped.push(word.term.trim());
          else throw caught;
        }
      }
      refreshDueCount();
      navigate(`/signs/${capture.id}`, { state: result });
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  };

  return (
    <div className="page scan">
      <header className="scan__header">
        <h1>Scan a sign</h1>
        <p className="page__lede">Photograph it, box the Korean, and keep the words worth learning.</p>
      </header>

      {error && <Notice tone="error">{error}</Notice>}

      <section className="scan__step" aria-labelledby="step-photo">
        <h2 id="step-photo">{photo ? 'Box the Korean text' : 'Photo of the sign'}</h2>

        {photo ? (
          <>
            <p className="scan__hint">
              Drag over the words you want to read. The whole photo is saved; the box marks the text and is what gets read.
            </p>
            <CropCanvas bitmap={photo} selection={selection} highlighted={highlighted} onSelect={setSelection} />
            {selection && (
              <button
                type="button"
                className="button button--quiet sign-photo__toggle"
                aria-pressed={highlighted}
                onClick={() => setHighlighted((value) => !value)}
              >
                {highlighted ? <Maximize size={16} aria-hidden="true" /> : <Focus size={16} aria-hidden="true" />}
                {highlighted ? 'Show the whole photo' : 'Highlight the text'}
              </button>
            )}
            {ocr.status === 'reading' ? (
              <div className="scan__progress" role="status">
                <span>{ocr.progress?.message ?? 'Reading the sign'}…</span>
                <progress value={ocr.progress?.progress ?? 0} max={1} />
              </div>
            ) : (
              <div className="scan__actions">
                <button type="button" className="button button--primary button--large" onClick={readText}>
                  <ScanText size={18} aria-hidden="true" />
                  {selection ? 'Read the boxed text' : 'Read the whole photo'}
                </button>
                <label className="button button--quiet">
                  <input type="file" accept="image/*" className="visually-hidden" onChange={choosePhoto} />
                  Use a different photo
                </label>
              </div>
            )}
          </>
        ) : (
          <div className="scan__start">
            <label className="photo-drop">
              <input type="file" accept="image/*" className="visually-hidden" onChange={choosePhoto} />
              <ImagePlus size={28} aria-hidden="true" />
              <span className="photo-drop__title">Take or choose a photo</span>
              <span className="photo-drop__detail">JPEG, PNG or WebP. The whole photo is saved, with your box marking the text.</span>
            </label>
            {!manual && (
              <button
                type="button"
                className="button button--quiet"
                onClick={() => {
                  setManual(true);
                  void pinCurrentLocation({ onlyIfEmpty: true });
                }}
              >
                No photo? Type the sign text instead
              </button>
            )}
          </div>
        )}
      </section>

      {showTextStep && (
        <section className="scan__step" aria-labelledby="step-text">
          <h2 id="step-text">What the sign says</h2>
          <TextAreaField
            label="Sign text"
            hint={manual ? 'Type the Korean exactly as it appears.' : 'Fix anything the reader got wrong before looking up words.'}
            lang="ko"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={500}
          />
          <div className="scan__actions">
            <button type="button" className="button button--primary" onClick={findWords} disabled={!text.trim() || analyzing}>
              {analyzing ? 'Looking up words…' : words ? 'Look up the words again' : 'Look up the words'}
            </button>
          </div>
        </section>
      )}

      {words && (
        <section className="scan__step" aria-labelledby="step-words">
          <h2 id="step-words">Words to keep</h2>
          {dictionary && !dictionary.lookupEnabled && (
            <Notice tone="info">
              The dictionary is switched off on this server, so type each meaning yourself.
            </Notice>
          )}
          {words.length === 0 && <p className="scan__hint">No Korean words were found in the text. Add them yourself below.</p>}
          <WordPicker words={words} errors={wordErrors} onChange={setWords} />
        </section>
      )}

      {words && (
        <section className="scan__step" aria-labelledby="step-place">
          <h2 id="step-place">Where you saw it</h2>
          <p className="scan__hint">
            {placeSource ? `${PLACE_SOURCE_TEXT[placeSource]} Tap the map to move the pin.` : 'Tap the map where you saw the sign.'}
          </p>
          <PlaceSearch
            near={place ?? location.position}
            onPick={(found) => {
              const at = { lat: found.lat, lng: found.lng };
              placeName.suggest(found.name, at);
              setPlace(at);
              setPlaceSource('search');
            }}
          />
          <PlacePicker
            value={place}
            onChange={(next) => {
              setPlace(next);
              setPlaceSource('map');
            }}
          />
          <div className="scan__place-row">
            <InputField
              label="Place name"
              placeholder="Gongneung Station, exit 2"
              value={placeName.label}
              hint={placeName.hint}
              maxLength={80}
              onChange={(event) => placeName.type(event.target.value)}
            />
            {location.status !== 'unavailable' && (
              <button type="button" className="button" onClick={() => void pinCurrentLocation()} disabled={location.status === 'locating'}>
                <LocateFixed size={16} aria-hidden="true" />
                {location.status === 'locating' ? 'Finding you…' : 'Pin where I am'}
              </button>
            )}
          </div>
          {location.status === 'denied' && <p className="field__hint">Location is blocked in this browser, so tap the map instead.</p>}
        </section>
      )}

      {words && (
        <div className="scan__save">
          <button type="button" className="button button--primary button--large" onClick={save} disabled={saving || !text.trim()}>
            {saving ? 'Saving…' : keptWords.length > 0 ? `Save sign and ${plural(keptWords.length, 'word')}` : 'Save sign without words'}
          </button>
        </div>
      )}
    </div>
  );
}
