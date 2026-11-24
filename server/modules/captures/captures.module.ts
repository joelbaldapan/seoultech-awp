import type { FeatureModule } from '../../core/module.ts';
import { serviceKey } from '../../core/services.ts';
import { SqliteCaptureRepository, captureMigrations } from './captures.repository.ts';
import { createCapturesRouter } from './captures.routes.ts';
import { CaptureService } from './captures.service.ts';
import { LocalDiskImageStore } from './imageStore.ts';

export const CaptureServiceKey = serviceKey<CaptureService>('captures.service');

export const capturesModule: FeatureModule = {
  name: 'captures',
  basePath: 'captures',
  migrations: captureMigrations,
  register(ctx) {
    const service = new CaptureService(new SqliteCaptureRepository(ctx.db), new LocalDiskImageStore(ctx.config.uploadDir));
    ctx.services.provide(CaptureServiceKey, service);
  },
  createRouter(ctx) {
    return createCapturesRouter(ctx.services.get(CaptureServiceKey));
  },
};
