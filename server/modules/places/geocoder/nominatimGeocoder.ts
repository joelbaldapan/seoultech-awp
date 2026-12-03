import type { Coordinates } from '../../../core/geo.ts';
import { type Geocoder, GeocoderUnavailableError, type PlaceResult } from './Geocoder.ts';

const ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'Signpost/1.0 (https://github.com/joelbaldapan/seoultech-awp)';
/** Nominatim's usage policy allows at most one request per second. */
const MIN_INTERVAL_MS = 1100;
/** How far around the learner to prefer results, in degrees (about 15 km). */
const BIAS_DEGREES = 0.15;
/** Results closer than this (in degrees, about 30 m) with the same name are duplicates. */
const SAME_PLACE_DEGREES = 0.0003;

interface NominatimRow {
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
}

type Fetch = typeof fetch;

/** OpenStreetMap's free geocoder. Results © OpenStreetMap contributors (ODbL). */
export class NominatimGeocoder implements Geocoder {
  readonly id = 'nominatim';
  private queue: Promise<unknown> = Promise.resolve();
  private lastRequestAt = 0;

  constructor(private readonly fetchImpl: Fetch = fetch) {}

  search(query: string, near?: Coordinates): Promise<PlaceResult[]> {
    // Requests run one at a time, spaced out to respect the rate limit.
    const run = this.queue.then(() => this.request(query, near));
    this.queue = run.catch(() => undefined);
    return run;
  }

  parse(rows: NominatimRow[]): PlaceResult[] {
    const results: PlaceResult[] = [];
    for (const row of rows) {
      const lat = Number(row.lat);
      const lng = Number(row.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !row.display_name) continue;

      const parts = row.display_name.split(',').map((part) => part.trim());
      const name = row.name?.trim() || parts[0] || row.display_name;
      const detail = parts.filter((part) => part !== name).slice(0, 4).join(', ');
      const duplicate = results.some(
        (other) => other.name === name && Math.abs(other.lat - lat) < SAME_PLACE_DEGREES && Math.abs(other.lng - lng) < SAME_PLACE_DEGREES,
      );
      if (!duplicate) results.push({ name, detail, lat, lng });
    }
    return results;
  }

  private async request(query: string, near?: Coordinates): Promise<PlaceResult[]> {
    const wait = this.lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    this.lastRequestAt = Date.now();

    const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '6', 'accept-language': 'en,ko' });
    if (near) {
      const box = [near.lng - BIAS_DEGREES, near.lat + BIAS_DEGREES, near.lng + BIAS_DEGREES, near.lat - BIAS_DEGREES];
      params.set('viewbox', box.map((value) => value.toFixed(4)).join(','));
    }

    let response: Response;
    try {
      response = await this.fetchImpl(`${ENDPOINT}?${params}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      throw new GeocoderUnavailableError(`The place search did not respond: ${(error as Error).message}`);
    }
    if (!response.ok) throw new GeocoderUnavailableError(`The place search answered with HTTP ${response.status}.`);
    return this.parse((await response.json()) as NominatimRow[]).slice(0, 5);
  }
}
