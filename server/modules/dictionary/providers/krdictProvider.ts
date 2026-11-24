import { XMLParser } from 'fast-xml-parser';
import { type DictionaryEntry, type DictionaryProvider, DictionaryUnavailableError } from './DictionaryProvider.ts';

const ENDPOINT = 'https://krdict.korean.go.kr/api/search';
const ENGLISH = '1';

const asArray = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const text = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
};

interface KrdictTranslation {
  trans_word?: unknown;
  trans_dfn?: unknown;
}

interface KrdictSense {
  definition?: unknown;
  translation?: KrdictTranslation | KrdictTranslation[];
}

interface KrdictItem {
  target_code?: unknown;
  word?: unknown;
  pos?: unknown;
  sense?: KrdictSense | KrdictSense[];
}

interface KrdictResponse {
  channel?: { item?: KrdictItem | KrdictItem[] };
  error?: { error_code?: unknown; message?: unknown };
}

export type Fetch = typeof fetch;

/**
 * The Korean Learners' Dictionary (한국어기초사전) from the National Institute of Korean Language.
 * Free key: https://krdict.korean.go.kr/openApi/openApiInfo
 */
export class KrdictProvider implements DictionaryProvider {
  readonly id = 'krdict';
  readonly label = "Korean Learners' Dictionary";
  private readonly parser = new XMLParser({ parseTagValue: false, trimValues: true });

  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: Fetch = fetch,
  ) {}

  async lookup(term: string): Promise<DictionaryEntry[]> {
    const url = new URL(ENDPOINT);
    url.search = new URLSearchParams({
      key: this.apiKey,
      q: term,
      part: 'word',
      sort: 'dict',
      num: '10',
      advanced: 'y',
      method: 'exact',
      translated: 'y',
      trans_lang: ENGLISH,
    }).toString();

    let body: string;
    try {
      const response = await this.fetchImpl(url, { signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      body = await response.text();
    } catch (error) {
      throw new DictionaryUnavailableError(`The dictionary did not respond: ${(error as Error).message}`);
    }
    return this.parse(body);
  }

  parse(xml: string): DictionaryEntry[] {
    const data = this.parser.parse(xml) as KrdictResponse;
    if (data.error) {
      throw new DictionaryUnavailableError(`The dictionary refused the request: ${text(data.error.message) ?? 'unknown error'}`);
    }

    return asArray(data.channel?.item).map((item) => {
      const senses = asArray(item.sense);
      const translations = senses.flatMap((sense) => asArray(sense.translation));
      const meanings = translations
        .map((translation) => text(translation.trans_word))
        .filter((meaning): meaning is string => meaning !== null)
        .flatMap((meaning) => meaning.split(/[;,]/).map((part) => part.trim()))
        .filter((meaning, index, all) => meaning !== '' && all.indexOf(meaning) === index)
        .slice(0, 4);

      return {
        headword: text(item.word) ?? '',
        partOfSpeech: text(item.pos),
        meanings,
        definitionKo: text(senses[0]?.definition),
        sourceId: text(item.target_code),
      };
    });
  }
}
