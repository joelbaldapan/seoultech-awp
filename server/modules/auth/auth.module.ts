import type { FeatureModule } from '../../core/module.ts';
import { serviceKey } from '../../core/services.ts';
import { createAuthRouter } from './auth.routes.ts';
import { AuthService } from './auth.service.ts';
import { BcryptPasswordHasher } from './passwordHasher.ts';
import { SqliteUserRepository, userMigrations } from './users.repository.ts';

export const AuthServiceKey = serviceKey<AuthService>('auth.service');

export const authModule: FeatureModule = {
  name: 'auth',
  basePath: 'auth',
  migrations: userMigrations,
  register(ctx) {
    const cost = ctx.config.env === 'test' ? 10 : 12;
    ctx.services.provide(AuthServiceKey, new AuthService(new SqliteUserRepository(ctx.db), new BcryptPasswordHasher(cost)));
  },
  createRouter(ctx) {
    return createAuthRouter(ctx.services.get(AuthServiceKey));
  },
};
