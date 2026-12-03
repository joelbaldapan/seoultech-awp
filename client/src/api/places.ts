import { http } from '../lib/http';
import type { Coordinates } from '../lib/types';

export interface PlaceResult {
  name: string;
  detail: string;
  lat: number;
  lng: number;
}

export const placesApi = {
  search: (query: string, near?: Coordinates) =>
    http.get<{ places: PlaceResult[] }>('/places/search', { q: query, lat: near?.lat, lng: near?.lng }).then((r) => r.places),
};
