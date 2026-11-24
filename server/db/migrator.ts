import type { Db } from './database.ts';

export interface Migration {
  /** Globally unique and stable, e.g. "captures-001-create". */
  id: string;
  up: string;
}

export function runMigrations(db: Db, migrations: readonly Migration[]): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const applied = new Set(
    db.prepare('SELECT id FROM schema_migrations').all().map((row) => (row as { id: string }).id),
  );
  const record = db.prepare('INSERT INTO schema_migrations (id) VALUES (?)');
  const newlyApplied: string[] = [];

  for (const migration of migrations) {
    if (applied.has(migration.id)) continue;
    db.transaction(() => {
      db.exec(migration.up);
      record.run(migration.id);
    })();
    newlyApplied.push(migration.id);
  }
  return newlyApplied;
}
