import type { Coordinates } from '../../../core/geo.ts';
import type { Db } from '../../../db/database.ts';
import type { Migration } from '../../../db/migrator.ts';
import type { Geocoder, PlaceResult } from './Geocoder.ts';

export const geocodeCacheMigrations: readonly Migration[] = [
  {
    id: 'places-001-geocode-cache',
    up: `
      CREATE TABLE geocode_cache (
        geocoder TEXT NOT NULL,
        cache_key TEXT NOT NULL,
        results TEXT NOT NULL,
        fetched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        PRIMARY KEY (geocoder, cache_key)
      );
    `,
  },
];

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/** Remembers searches so the same query near the same area is answered without a request. */
export class CachingGeocoder implements Geocoder {
  constructor(
    private readonly inner: Geocoder,
    private readonly db: Db,
  ) {}

  get id() {
    return this.inner.id;
  }

  async search(query: string, near?: Coordinates): Promise<PlaceResult[]> {
    // Round the bias to about 10 km so nearby searches share a cache entry.
    const area = near ? `${near.lat.toFixed(1)},${near.lng.toFixed(1)}` : 'anywhere';
    const key = `${query.trim().toLowerCase()}|${area}`;

    const cached = this.db
      .prepare('SELECT results, fetched_at FROM geocode_cache WHERE geocoder = ? AND cache_key = ?')
      .get(this.inner.id, key) as { results: string; fetched_at: string } | undefined;
    if (cached && Date.now() - Date.parse(cached.fetched_at) < SEVEN_DAYS_MS) {
      return JSON.parse(cached.results) as PlaceResult[];
    }

    const results = await this.inner.search(query, near);
    this.db
      .prepare(
        `INSERT INTO geocode_cache (geocoder, cache_key, results) VALUES (?, ?, ?)
         ON CONFLICT (geocoder, cache_key) DO UPDATE SET results = excluded.results, fetched_at = excluded.fetched_at`,
      )
      .run(this.inner.id, key, JSON.stringify(results));
    return results;
  }
}
