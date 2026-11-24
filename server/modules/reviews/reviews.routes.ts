import { Router } from 'express';
import { z } from 'zod';
import { bothOrNeither, latitude, longitude } from '../../core/http/schemas.ts';
import { parseInput } from '../../core/http/validation.ts';
import { currentUserId, requireAuth } from '../../core/security/requireAuth.ts';
import type { ReviewService } from './reviews.service.ts';
import { GRADES } from './scheduling/Scheduler.ts';

const PIN_MESSAGE = { message: 'Send both latitude and longitude, or neither.', path: ['lat'] };

const QueueSchema = z
  .object({ lat: latitude, lng: longitude, limit: z.coerce.number().int().min(1).max(100).default(20) })
  .refine(bothOrNeither, PIN_MESSAGE);

const RecordSchema = z
  .object({
    cardId: z.coerce.number({ error: 'Say which word you reviewed.' }).int().positive(),
    grade: z.enum(GRADES, { error: 'Grade must be again, hard, good or easy.' }),
    lat: latitude,
    lng: longitude,
  })
  .refine(bothOrNeither, PIN_MESSAGE);

const HistorySchema = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) });

const learnerFrom = (input: { lat?: number | undefined; lng?: number | undefined }) =>
  input.lat !== undefined && input.lng !== undefined ? { lat: input.lat, lng: input.lng } : undefined;

export function createReviewsRouter(reviews: ReviewService): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/queue', (req, res) => {
    const input = parseInput(QueueSchema, req.query);
    res.json(reviews.queue(currentUserId(req), { learner: learnerFrom(input), limit: input.limit }));
  });

  router.get('/', (req, res) => {
    const { limit } = parseInput(HistorySchema, req.query);
    res.json(reviews.recent(currentUserId(req), limit));
  });

  router.post('/', (req, res) => {
    const input = parseInput(RecordSchema, req.body);
    const result = reviews.record(currentUserId(req), { cardId: input.cardId, grade: input.grade, learner: learnerFrom(input) });
    res.status(201).json(result);
  });

  return router;
}
