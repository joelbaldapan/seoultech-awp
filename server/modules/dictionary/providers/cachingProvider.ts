import type { Db } from '../../../db/database.ts';
import type { Migration } from '../../../db/migrator.ts';
import type { DictionaryEntry, DictionaryProvider } from './DictionaryProvider.ts';

export const dictionaryCacheMigrations: readonly Migration[] = [
  {
    id: 'dictionary-001-cache',
    up: `
      CREATE TABLE dictionary_cache (
        provider TEXT NOT NULL,
        term TEXT NOT NULL,
        entries TEXT NOT NULL,
        fetched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        PRIMARY KEY (provider, term)
      );
    `,
  },
];

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Wraps any provider with a SQLite cache, so a word looked up once never spends
 * the daily API quota again. Works the same for every provider (decorator).
 */
export class CachingDictionaryProvider implements DictionaryProvider {
  constructor(
    private readonly inner: DictionaryProvider,
    private readonly db: Db,
  ) {}

  get id() {
    return this.inner.id;
  }

  get label() {
    return this.inner.label;
  }

  async lookup(term: string): Promise<DictionaryEntry[]> {
    const cached = this.db
      .prepare('SELECT entries, fetched_at FROM dictionary_cache WHERE provider = ? AND term = ?')
      .get(this.inner.id, term) as { entries: string; fetched_at: string } | undefined;

    if (cached && Date.now() - Date.parse(cached.fetched_at) < THIRTY_DAYS_MS) {
      return JSON.parse(cached.entries) as DictionaryEntry[];
    }

    const entries = await this.inner.lookup(term);
    this.db
      .prepare(
        `INSERT INTO dictionary_cache (provider, term, entries) VALUES (?, ?, ?)
         ON CONFLICT (provider, term) DO UPDATE SET entries = excluded.entries, fetched_at = excluded.fetched_at`,
      )
      .run(this.inner.id, term, JSON.stringify(entries));
    return entries;
  }
}
