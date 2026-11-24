import path from 'node:path';
import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  SESSION_SECRET: z
    .string({ error: 'SESSION_SECRET is missing. Copy .env.example to .env and set it.' })
    .min(32, 'SESSION_SECRET must be at least 32 characters long.'),
  DATABASE_PATH: z.string().default('data/signpost.db'),
  UPLOAD_DIR: z.string().default('data/uploads'),
  KRDICT_API_KEY: z.string().optional(),
});

export interface AppConfig {
  env: 'development' | 'production' | 'test';
  port: number;
  sessionSecret: string;
  databasePath: string;
  uploadDir: string;
  krdictApiKey: string | undefined;
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = ConfigSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `  - ${issue.message}`).join('\n');
    throw new Error(`Signpost cannot start because the environment is misconfigured:\n${problems}`);
  }
  const env = parsed.data;
  return {
    env: env.NODE_ENV,
    port: env.PORT,
    sessionSecret: env.SESSION_SECRET,
    databasePath: env.DATABASE_PATH === ':memory:' ? ':memory:' : path.resolve(env.DATABASE_PATH),
    uploadDir: path.resolve(env.UPLOAD_DIR),
    krdictApiKey: env.KRDICT_API_KEY?.trim() || undefined,
  };
}
