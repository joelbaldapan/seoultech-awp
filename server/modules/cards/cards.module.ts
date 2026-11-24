import type { FeatureModule } from '../../core/module.ts';
import { serviceKey } from '../../core/services.ts';
import { CaptureServiceKey } from '../captures/captures.module.ts';
import { SqliteCardRepository, cardMigrations } from './cards.repository.ts';
import { createCardsRouter } from './cards.routes.ts';
import { CardService } from './cards.service.ts';

export const CardServiceKey = serviceKey<CardService>('cards.service');

export const cardsModule: FeatureModule = {
  name: 'cards',
  basePath: 'cards',
  migrations: cardMigrations,
  register(ctx) {
    const service = new CardService(new SqliteCardRepository(ctx.db), ctx.services.get(CaptureServiceKey));
    ctx.services.provide(CardServiceKey, service);
  },
  createRouter(ctx) {
    return createCardsRouter(ctx.services.get(CardServiceKey));
  },
};
