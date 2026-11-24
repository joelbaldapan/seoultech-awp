import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import session from 'express-session';
import helmet from 'helmet';
import type { AppConfig } from './config.ts';
import { errorHandler, notFoundHandler } from './core/http/errorHandler.ts';
import type { AppContext, FeatureModule } from './core/module.ts';
import { csrfGuard } from './core/security/csrfGuard.ts';
import { ServiceRegistry } from './core/services.ts';
import { SESSION_COOKIE } from './core/session/sessionCookie.ts';
import { SqliteSessionStore, sessionMigrations } from './core/session/sqliteSessionStore.ts';
import type { Db } from './db/database.ts';
import { runMigrations } from './db/migrator.ts';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const CLIENT_DIST = path.resolve('dist/client');

export interface CreateAppOptions {
  config: AppConfig;
  db: Db;
  modules: readonly FeatureModule[];
  serveClient?: boolean;
}

export interface App {
  express: Express;
  /** Services built by the modules; used by scripts such as the seed. */
  ctx: AppContext;
  close(): void;
}

export function createApp({ config, db, modules, serveClient = true }: CreateAppOptions): App {
  runMigrations(db, [...sessionMigrations, ...modules.flatMap((module) => module.migrations ?? [])]);

  const ctx: AppContext = { db, config, services: new ServiceRegistry() };
  for (const module of modules) module.register?.(ctx);

  const app = express();
  const sessionStore = new SqliteSessionStore(db);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: { directives: contentSecurityPolicy() },
      // Map tiles from openstreetmap.org require a Referer; send the origin only, never the path.
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(
    session({
      name: SESSION_COOKIE,
      secret: config.sessionSecret,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: SEVEN_DAYS_MS },
    }),
  );

  const api = express.Router();
  api.use(csrfGuard);
  for (const module of modules) {
    api.use(`/${module.basePath}`, module.createRouter(ctx));
  }
  api.use(notFoundHandler);
  app.use('/api', api);

  if (serveClient && fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || !req.accepts('html')) return next();
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  app.use(errorHandler);

  return {
    express: app,
    ctx,
    close: () => sessionStore.close(),
  };
}

function contentSecurityPolicy() {
  const jsdelivr = 'https://cdn.jsdelivr.net';
  return {
    defaultSrc: ["'self'"],
    // OCR runs Tesseract (WebAssembly) in a worker that loads its engine and Korean model from jsDelivr.
    scriptSrc: ["'self'", "'wasm-unsafe-eval'", 'blob:', jsdelivr],
    workerSrc: ["'self'", 'blob:'],
    connectSrc: ["'self'", jsdelivr],
    imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org'],
    styleSrc: ["'self'"],
    fontSrc: ["'self'", 'data:'],
    objectSrc: ["'none'"],
    frameAncestors: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
  };
}
