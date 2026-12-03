import type { Coordinates } from '../../../core/geo.ts';

export interface PlaceResult {
  /** Short name, e.g. "Gongneung Station". */
  name: string;
  /** The rest of the address, for telling similar names apart. */
  detail: string;
  lat: number;
  lng: number;
}

export interface Geocoder {
  readonly id: string;
  /** Finds places matching the query, preferring ones near `near` when given. */
  search(query: string, near?: Coordinates): Promise<PlaceResult[]>;
}

export class GeocoderUnavailableError extends Error {}
