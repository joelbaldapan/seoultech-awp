import type { Coordinates } from '../../../core/geo.ts';
import { type Geocoder, GeocoderUnavailableError, type PlaceResult, type ReverseGeocoder } from './Geocoder.ts';

const SEARCH_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const REVERSE_ENDPOINT = 'https://nominatim.openstreetmap.org/reverse';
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

interface NominatimReverse extends NominatimRow {
  error?: string;
  address?: Record<string, string | undefined>;
}

/** Address parts that describe an area, most specific first. */
const AREA_KEYS = ['neighbourhood', 'quarter', 'suburb', 'city_district', 'borough', 'city', 'town', 'village'];

type Fetch = typeof fetch;

/** OpenStreetMap's free geocoder. Results © OpenStreetMap contributors (ODbL). */
export class NominatimGeocoder implements Geocoder, ReverseGeocoder {
  readonly id = 'nominatim';
  private queue: Promise<unknown> = Promise.resolve();
  private lastRequestAt = 0;

  constructor(private readonly fetchImpl: Fetch = fetch) {}

  search(query: string, near?: Coordinates): Promise<PlaceResult[]> {
    const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '6', 'accept-language': 'en,ko' });
    if (near) {
      const box = [near.lng - BIAS_DEGREES, near.lat + BIAS_DEGREES, near.lng + BIAS_DEGREES, near.lat - BIAS_DEGREES];
      params.set('viewbox', box.map((value) => value.toFixed(4)).join(','));
    }
    return this.enqueue(async () => this.parse((await this.request(SEARCH_ENDPOINT, params)) as NominatimRow[]).slice(0, 5));
  }

  reverse(at: Coordinates): Promise<PlaceResult | null> {
    // Zoom 18 names the nearest building, shop or stop when OpenStreetMap has one.
    const params = new URLSearchParams({ lat: String(at.lat), lon: String(at.lng), format: 'jsonv2', zoom: '18', 'accept-language': 'en,ko' });
    return this.enqueue(async () => this.parseReverse((await this.request(REVERSE_ENDPOINT, params)) as NominatimReverse, at));
  }

  /** A short label for a point: "name, road", or "road, area" when the point has no name. */
  parseReverse(data: NominatimReverse, at: Coordinates): PlaceResult | null {
    if (data.error || !data.display_name) return null;
    const address = data.address ?? {};
    const area = AREA_KEYS.map((key) => address[key]).find(Boolean);
    const name = data.name?.trim();
    const parts = name ? [name, address.road] : [address.road, area];
    const label = [...new Set(parts.filter((part): part is string => Boolean(part?.trim())))].join(', ');
    if (!label) return null;
    return { name: label.slice(0, 80), detail: area ?? '', lat: at.lat, lng: at.lng };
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

  /** Requests run one at a time, spaced out to respect the rate limit. */
  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const wait = this.lastRequestAt + MIN_INTERVAL_MS - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      this.lastRequestAt = Date.now();
      return task();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async request(endpoint: string, params: URLSearchParams): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${endpoint}?${params}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      throw new GeocoderUnavailableError(`The place search did not respond: ${(error as Error).message}`);
    }
    if (!response.ok) throw new GeocoderUnavailableError(`The place search answered with HTTP ${response.status}.`);
    return response.json();
  }
}
