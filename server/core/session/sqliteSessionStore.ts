import session, { type SessionData } from 'express-session';
import type { Db } from '../../db/database.ts';
import type { Migration } from '../../db/migrator.ts';

export const sessionMigrations: readonly Migration[] = [
  {
    id: 'sessions-001-create',
    up: `
      CREATE TABLE sessions (
        sid TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE INDEX sessions_expires_at ON sessions (expires_at);
    `,
  },
];

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** Keeps sessions in SQLite so signing in survives a server restart. */
export class SqliteSessionStore extends session.Store {
  private readonly cleanupTimer: NodeJS.Timeout;

  constructor(private readonly db: Db) {
    super();
    this.cleanupTimer = setInterval(() => this.removeExpired(), 15 * 60 * 1000);
    this.cleanupTimer.unref();
  }

  override get(sid: string, callback: (err: unknown, session?: SessionData | null) => void): void {
    try {
      const row = this.db
        .prepare('SELECT data FROM sessions WHERE sid = ? AND expires_at > ?')
        .get(sid, Date.now()) as { data: string } | undefined;
      callback(null, row ? (JSON.parse(row.data) as SessionData) : null);
    } catch (error) {
      callback(error);
    }
  }

  override set(sid: string, data: SessionData, callback?: (err?: unknown) => void): void {
    try {
      this.db
        .prepare(
          `INSERT INTO sessions (sid, data, expires_at) VALUES (?, ?, ?)
           ON CONFLICT (sid) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at`,
        )
        .run(sid, JSON.stringify(data), this.expiryOf(data));
      callback?.();
    } catch (error) {
      callback?.(error);
    }
  }

  override touch(sid: string, data: SessionData, callback?: () => void): void {
    this.db.prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?').run(this.expiryOf(data), sid);
    callback?.();
  }

  override destroy(sid: string, callback?: (err?: unknown) => void): void {
    try {
      this.db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
      callback?.();
    } catch (error) {
      callback?.(error);
    }
  }

  close(): void {
    clearInterval(this.cleanupTimer);
  }

  private removeExpired(): void {
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  }

  private expiryOf(data: SessionData): number {
    const expires = data.cookie?.expires;
    return expires ? new Date(expires).getTime() : Date.now() + ONE_DAY_MS;
  }
}
