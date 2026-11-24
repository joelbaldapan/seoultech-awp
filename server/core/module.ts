import type { Router } from 'express';
import type { AppConfig } from '../config.ts';
import type { Db } from '../db/database.ts';
import type { Migration } from '../db/migrator.ts';
import type { ServiceRegistry } from './services.ts';

export interface AppContext {
  db: Db;
  config: AppConfig;
  services: ServiceRegistry;
}

/**
 * A feature is a self-contained slice of the API: its tables, its services and its routes.
 * Adding a feature means writing a new module and listing it in server/modules/index.ts;
 * existing modules do not need to change.
 */
export interface FeatureModule {
  name: string;
  /** Mounted under /api/<basePath>. */
  basePath: string;
  migrations?: readonly Migration[];
  /** Phase 1: build services and publish the ones other modules may depend on. */
  register?(ctx: AppContext): void;
  /** Phase 2: build the router. Every module has registered its services by now. */
  createRouter(ctx: AppContext): Router;
}
