import { Router } from 'express';
import { z } from 'zod';
import { optionalText } from '../../core/http/schemas.ts';
import { parseId, parseInput } from '../../core/http/validation.ts';
import { currentUserId, requireAuth } from '../../core/security/requireAuth.ts';
import type { CardService } from './cards.service.ts';

const term = z
  .string({ error: 'Add the Korean word.' })
  .trim()
  .min(1, 'Add the Korean word.')
  .max(40, 'Keep the word under 40 characters.')
  .regex(/[가-힣]/, 'The word should contain Korean (Hangul).');

const meaning = z
  .string({ error: 'Add what the word means.' })
  .trim()
  .min(1, 'Add what the word means.')
  .max(120, 'Keep the meaning under 120 characters.');

const CreateCardSchema = z.object({
  captureId: z.coerce.number({ error: 'Say which sign this word came from.' }).int().positive(),
  term,
  meaning,
  sourceId: optionalText(40, 'That dictionary id is too long.'),
});

const UpdateCardSchema = z
  .object({ term: term.optional(), meaning: meaning.optional() })
  .refine((value) => value.term !== undefined || value.meaning !== undefined, { message: 'Send a new word or meaning.' });

const ListCardsSchema = z.object({
  captureId: z.coerce.number().int().positive().optional(),
});

export function createCardsRouter(cards: CardService): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (req, res) => {
    const filter = parseInput(ListCardsSchema, req.query);
    res.json({ cards: cards.list(currentUserId(req), filter) });
  });

  router.get('/summary', (req, res) => {
    res.json(cards.counts(currentUserId(req), new Date()));
  });

  router.post('/', (req, res) => {
    const input = parseInput(CreateCardSchema, req.body);
    res.status(201).json({ card: cards.create(currentUserId(req), input) });
  });

  router.get('/:id', (req, res) => {
    res.json({ card: cards.get(currentUserId(req), parseId(req.params.id)) });
  });

  router.patch('/:id', (req, res) => {
    const patch = parseInput(UpdateCardSchema, req.body);
    res.json({ card: cards.update(currentUserId(req), parseId(req.params.id), patch) });
  });

  router.delete('/:id', (req, res) => {
    cards.delete(currentUserId(req), parseId(req.params.id));
    res.status(204).end();
  });

  return router;
}
