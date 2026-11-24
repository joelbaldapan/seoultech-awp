import type { FeatureModule } from '../core/module.ts';
import { authModule } from './auth/auth.module.ts';
import { capturesModule } from './captures/captures.module.ts';

/**
 * Every feature of the API. Order matters only for dependencies: a module that uses
 * another module's service (cards uses captures) is listed after it.
 */
export const modules: readonly FeatureModule[] = [authModule, capturesModule];
