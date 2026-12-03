import { type DictionaryEntry, type DictionaryProvider, DictionaryUnavailableError } from './DictionaryProvider.ts';
import type { Fetch } from './krdictProvider.ts';

const ENDPOINT = 'https://en.wiktionary.org/api/rest_v1/page/definition/';
// Wikimedia asks API clients to identify themselves.
const USER_AGENT = 'Signpost/1.0 (https://github.com/joelbaldapan/seoultech-awp)';
const MAX_MEANINGS = 4;

interface WiktionarySense {
  definition?: string;
}

interface WiktionaryEntry {
  partOfSpeech?: string;
  definitions?: WiktionarySense[];
}

type WiktionaryResponse = Record<string, WiktionaryEntry[] | undefined>;

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

/** Definitions arrive as HTML fragments; keep only their text. */
function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * English Wiktionary's Korean entries. Free and keyless, so meanings fill in even when
 * no KRDict key is configured. Content is CC BY-SA, credited in the README.
 */
export class WiktionaryProvider implements DictionaryProvider {
  readonly id = 'wiktionary';
  readonly label = 'Wiktionary';

  constructor(private readonly fetchImpl: Fetch = fetch) {}

  async lookup(term: string): Promise<DictionaryEntry[]> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${ENDPOINT}${encodeURIComponent(term)}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      });
    } catch (error) {
      throw new DictionaryUnavailableError(`Wiktionary did not respond: ${(error as Error).message}`);
    }

    if (response.status === 404) return [];
    if (!response.ok) throw new DictionaryUnavailableError(`Wiktionary answered with HTTP ${response.status}.`);
    return this.parse(term, (await response.json()) as WiktionaryResponse);
  }

  parse(term: string, data: WiktionaryResponse): DictionaryEntry[] {
    return (data.ko ?? [])
      .map((entry) => {
        const meanings = (entry.definitions ?? [])
          .map((sense) => plainText(sense.definition ?? ''))
          .filter((definition) => definition !== '' && !/^(alternative|hangul|eumhun|obsolete)\b/i.test(definition))
          .flatMap((definition) => definition.split(';').map((part) => part.trim()))
          .filter((meaning, index, all) => meaning !== '' && all.indexOf(meaning) === index)
          .slice(0, MAX_MEANINGS);
        return {
          headword: term,
          partOfSpeech: entry.partOfSpeech ?? null,
          meanings,
          definitionKo: null,
          sourceId: null,
        };
      })
      .filter((entry) => entry.meanings.length > 0);
  }
}
