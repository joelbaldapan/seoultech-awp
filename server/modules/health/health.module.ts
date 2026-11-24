import { Router } from 'express';
import type { FeatureModule } from '../../core/module.ts';

/** Lets the hosting platform check that the server is up and can reach its database. */
export const healthModule: FeatureModule = {
  name: 'health',
  basePath: 'health',
  createRouter(ctx) {
    const router = Router();
    router.get('/', (_req, res) => {
      ctx.db.prepare('SELECT 1').get();
      res.json({ status: 'ok' });
    });
    return router;
  },
};
