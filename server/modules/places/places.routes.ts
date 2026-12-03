import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { HttpError } from '../../core/http/errors.ts';
import { bothOrNeither, latitude, longitude } from '../../core/http/schemas.ts';
import { parseInput } from '../../core/http/validation.ts';
import { currentUserId, requireAuth } from '../../core/security/requireAuth.ts';
import { type Geocoder, GeocoderUnavailableError, type ReverseGeocoder } from './geocoder/Geocoder.ts';

const SearchSchema = z
  .object({
    q: z.string({ error: 'Type a place to search for.' }).trim().min(2, 'Type at least 2 characters.').max(120, 'Keep the search under 120 characters.'),
    lat: latitude,
    lng: longitude,
  })
  .refine(bothOrNeither, { message: 'Send both latitude and longitude, or neither.', path: ['lat'] });

const ReverseSchema = z.object({
  lat: z.coerce.number({ error: 'Latitude must be a number.' }).min(-90).max(90),
  lng: z.coerce.number({ error: 'Longitude must be a number.' }).min(-180).max(180),
});

const unavailable = (error: unknown, message: string): never => {
  if (error instanceof GeocoderUnavailableError) throw new HttpError(502, message);
  throw error;
};

export function createPlacesRouter(geocoder: Geocoder & ReverseGeocoder): Router {
  const router = Router();
  router.use(requireAuth);
  router.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit: 15,
      keyGenerator: (req) => `user:${currentUserId(req)}`,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { message: 'You are searching very quickly. Wait a minute and try again.' } },
    }),
  );

  router.get('/search', async (req, res) => {
    const input = parseInput(SearchSchema, req.query);
    const near = input.lat !== undefined && input.lng !== undefined ? { lat: input.lat, lng: input.lng } : undefined;
    try {
      res.json({ places: await geocoder.search(input.q, near) });
    } catch (error) {
      unavailable(error, 'Place search is not responding right now. Tap the map to place the pin instead.');
    }
  });

  router.get('/reverse', async (req, res) => {
    const at = parseInput(ReverseSchema, req.query);
    try {
      res.json({ place: await geocoder.reverse(at) });
    } catch (error) {
      unavailable(error, 'Could not look up a name for this spot. Type the place name yourself.');
    }
  });

  return router;
}
