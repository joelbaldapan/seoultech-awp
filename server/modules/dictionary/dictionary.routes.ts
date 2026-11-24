import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { HttpError } from '../../core/http/errors.ts';
import { parseInput } from '../../core/http/validation.ts';
import { currentUserId, requireAuth } from '../../core/security/requireAuth.ts';
import type { DictionaryService } from './dictionary.service.ts';
import { DictionaryUnavailableError } from './providers/DictionaryProvider.ts';

const AnalyzeSchema = z.object({
  text: z.string({ error: 'Send the text to analyse.' }).trim().min(1, 'Send the text to analyse.').max(500, 'Keep the text under 500 characters.'),
});

const LookupSchema = z.object({
  q: z.string({ error: 'Send a word to look up.' }).trim().min(1, 'Send a word to look up.').max(40, 'Look up one word at a time.'),
});

export function createDictionaryRouter(dictionary: DictionaryService): Router {
  const router = Router();
  router.use(requireAuth);

  // Lookups spend a shared daily API quota, so each account gets a fair share.
  router.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit: 30,
      keyGenerator: (req) => `user:${currentUserId(req)}`,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { message: 'You are looking up words very quickly. Wait a minute and try again.' } },
    }),
  );

  router.get('/status', (_req, res) => {
    res.json(dictionary.status());
  });

  router.post('/analyze', async (req, res) => {
    const { text } = parseInput(AnalyzeSchema, req.body);
    res.json(await dictionary.analyze(text));
  });

  router.get('/lookup', async (req, res) => {
    const { q } = parseInput(LookupSchema, req.query);
    try {
      res.json({ entries: await dictionary.lookup(q) });
    } catch (error) {
      if (error instanceof DictionaryUnavailableError) {
        throw new HttpError(502, 'The dictionary is not responding right now. Type the meaning yourself for now.');
      }
      throw error;
    }
  });

  return router;
}
