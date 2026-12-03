import type { FeatureModule } from '../core/module.ts';
import { authModule } from './auth/auth.module.ts';
import { capturesModule } from './captures/captures.module.ts';
import { cardsModule } from './cards/cards.module.ts';
import { dictionaryModule } from './dictionary/dictionary.module.ts';
import { healthModule } from './health/health.module.ts';
import { placesModule } from './places/places.module.ts';
import { reviewsModule } from './reviews/reviews.module.ts';

/**
 * Every feature of the API. Order matters only for dependencies: a module that uses
 * another module's service (cards uses captures) is listed after it.
 */
export const modules: readonly FeatureModule[] = [healthModule, authModule, capturesModule, dictionaryModule, cardsModule, reviewsModule, placesModule];
