import type { FeatureModule } from '../../core/module.ts';
import { serviceKey } from '../../core/services.ts';
import { CardServiceKey } from '../cards/cards.module.ts';
import { SqliteReviewRepository, reviewMigrations } from './reviews.repository.ts';
import { createReviewsRouter } from './reviews.routes.ts';
import { ReviewService } from './reviews.service.ts';
import { Sm2Scheduler } from './scheduling/sm2Scheduler.ts';

export const ReviewServiceKey = serviceKey<ReviewService>('reviews.service');

export const reviewsModule: FeatureModule = {
  name: 'reviews',
  basePath: 'reviews',
  migrations: reviewMigrations,
  register(ctx) {
    const service = new ReviewService(ctx.services.get(CardServiceKey), new SqliteReviewRepository(ctx.db), new Sm2Scheduler());
    ctx.services.provide(ReviewServiceKey, service);
  },
  createRouter(ctx) {
    return createReviewsRouter(ctx.services.get(ReviewServiceKey));
  },
};
