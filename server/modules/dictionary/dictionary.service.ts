import { type DictionaryEntry, type DictionaryProvider, DictionaryUnavailableError } from './providers/DictionaryProvider.ts';
import type { Tokenizer } from './tokenizer/Tokenizer.ts';

export interface AnalyzedWord {
  surface: string;
  /** The dictionary form that matched, or the surface form when nothing matched. */
  lemma: string;
  entries: DictionaryEntry[];
}

export interface Analysis {
  words: AnalyzedWord[];
  /** False when the dictionary could not be reached; the learner can still type meanings. */
  dictionaryAvailable: boolean;
}

export class DictionaryService {
  constructor(
    private readonly provider: DictionaryProvider,
    private readonly tokenizer: Tokenizer,
  ) {}

  status() {
    return { provider: this.provider.id, label: this.provider.label, lookupEnabled: this.provider.id !== 'manual' };
  }

  async analyze(text: string): Promise<Analysis> {
    const tokens = this.tokenizer.tokenize(text);
    let dictionaryAvailable = true;

    const words = await Promise.all(
      tokens.map(async (token): Promise<AnalyzedWord> => {
        for (const candidate of token.candidates) {
          try {
            const entries = await this.provider.lookup(candidate);
            if (entries.length > 0) return { surface: token.surface, lemma: candidate, entries };
          } catch (error) {
            if (!(error instanceof DictionaryUnavailableError)) throw error;
            dictionaryAvailable = false;
            break;
          }
        }
        return { surface: token.surface, lemma: token.candidates.at(-1) ?? token.surface, entries: [] };
      }),
    );

    return { words, dictionaryAvailable };
  }

  async lookup(term: string): Promise<DictionaryEntry[]> {
    return this.provider.lookup(term);
  }
}
