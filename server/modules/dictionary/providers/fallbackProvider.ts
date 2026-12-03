import { type DictionaryEntry, type DictionaryProvider, DictionaryUnavailableError } from './DictionaryProvider.ts';

/**
 * Asks each provider in order and returns the first non-empty answer. A provider that is
 * down is skipped; only when every provider is down does the lookup count as unavailable.
 */
export class FallbackDictionaryProvider implements DictionaryProvider {
  readonly id: string;
  readonly label: string;

  constructor(private readonly providers: readonly DictionaryProvider[]) {
    if (providers.length === 0) throw new Error('FallbackDictionaryProvider needs at least one provider.');
    this.id = providers.map((provider) => provider.id).join('+');
    this.label = providers.map((provider) => provider.label).join(', then ');
  }

  async lookup(term: string): Promise<DictionaryEntry[]> {
    let reachedAny = false;
    for (const provider of this.providers) {
      try {
        const entries = await provider.lookup(term);
        reachedAny = true;
        if (entries.length > 0) return entries;
      } catch (error) {
        if (!(error instanceof DictionaryUnavailableError)) throw error;
      }
    }
    if (!reachedAny) throw new DictionaryUnavailableError('No dictionary could be reached.');
    return [];
  }
}
