import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { HttpError } from '../../core/http/errors.ts';
import { bothOrNeither, latitude, longitude } from '../../core/http/schemas.ts';
import { parseInput } from '../../core/http/validation.ts';
import { currentUserId, requireAuth } from '../../core/security/requireAuth.ts';
import { type Geocoder, GeocoderUnavailableError } from './geocoder/Geocoder.ts';

const SearchSchema = z
  .object({
    q: z.string({ error: 'Type a place to search for.' }).trim().min(2, 'Type at least 2 characters.').max(120, 'Keep the search under 120 characters.'),
    lat: latitude,
    lng: longitude,
  })
  .refine(bothOrNeither, { message: 'Send both latitude and longitude, or neither.', path: ['lat'] });

export function createPlacesRouter(geocoder: Geocoder): Router {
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
      if (error instanceof GeocoderUnavailableError) {
        throw new HttpError(502, 'Place search is not responding right now. Tap the map to place the pin instead.');
      }
      throw error;
    }
  });

  return router;
}
