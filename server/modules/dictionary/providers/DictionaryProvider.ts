export interface DictionaryEntry {
  headword: string;
  partOfSpeech: string | null;
  /** Short English equivalents, e.g. ["exit", "way out"]. */
  meanings: string[];
  /** Learner-friendly Korean definition, when the source has one. */
  definitionKo: string | null;
  /** The source's own id for this entry, for linking back to it. */
  sourceId: string | null;
}

export interface DictionaryProvider {
  readonly id: string;
  readonly label: string;
  lookup(term: string): Promise<DictionaryEntry[]>;
}

export class DictionaryUnavailableError extends Error {}
