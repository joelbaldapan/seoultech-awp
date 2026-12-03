export interface User {
  id: number;
  email: string;
  createdAt: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

/** The boxed text inside a photo, as fractions (0 to 1) of its width and height. */
export interface Highlight {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Capture {
  id: number;
  text: string;
  placeLabel: string | null;
  lat: number | null;
  lng: number | null;
  hasImage: boolean;
  highlight: Highlight | null;
  createdAt: string;
  updatedAt: string;
}

export interface Card {
  id: number;
  captureId: number;
  term: string;
  meaning: string;
  sourceId: string | null;
  ease: number;
  intervalDays: number;
  repetitions: number;
  dueAt: string;
  createdAt: string;
  place: {
    label: string | null;
    lat: number | null;
    lng: number | null;
    signText: string;
    hasImage: boolean;
    highlight: Highlight | null;
  };
}

export type Grade = 'again' | 'hard' | 'good' | 'easy';

export interface QueuedCard extends Card {
  distanceMetres: number | null;
  preview: Record<Grade, number>;
}

export interface ReviewQueue {
  ordering: 'nearby' | 'due';
  dueCount: number;
  cards: QueuedCard[];
}

export interface DictionaryEntry {
  headword: string;
  partOfSpeech: string | null;
  meanings: string[];
  definitionKo: string | null;
  sourceId: string | null;
}

export interface AnalyzedWord {
  surface: string;
  lemma: string;
  entries: DictionaryEntry[];
}

export interface Analysis {
  words: AnalyzedWord[];
  dictionaryAvailable: boolean;
}

export interface DictionaryStatus {
  provider: string;
  label: string;
  lookupEnabled: boolean;
}
