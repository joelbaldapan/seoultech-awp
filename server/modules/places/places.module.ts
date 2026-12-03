import type { FeatureModule } from '../../core/module.ts';
import { CachingGeocoder, geocodeCacheMigrations } from './geocoder/cachingGeocoder.ts';
import { NominatimGeocoder } from './geocoder/nominatimGeocoder.ts';
import { createPlacesRouter } from './places.routes.ts';

/** Place search for pinning signs. To use another geocoder, implement Geocoder and swap it in here. */
export const placesModule: FeatureModule = {
  name: 'places',
  basePath: 'places',
  migrations: geocodeCacheMigrations,
  createRouter(ctx) {
    return createPlacesRouter(new CachingGeocoder(new NominatimGeocoder(), ctx.db));
  },
};
