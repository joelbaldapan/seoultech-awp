import type { DictionaryEntry, DictionaryProvider } from './DictionaryProvider.ts';

/** Used when no dictionary key is configured: the learner types meanings themselves. */
export class ManualDictionaryProvider implements DictionaryProvider {
  readonly id = 'manual';
  readonly label = 'No dictionary connected';

  async lookup(): Promise<DictionaryEntry[]> {
    return [];
  }
}
