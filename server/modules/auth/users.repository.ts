import type { Db } from '../../db/database.ts';
import type { Migration } from '../../db/migrator.ts';

export interface User {
  id: number;
  email: string;
  createdAt: string;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

export interface UserRepository {
  findByEmail(email: string): UserWithPassword | undefined;
  findById(id: number): User | undefined;
  create(email: string, passwordHash: string): User;
}

export const userMigrations: readonly Migration[] = [
  {
    id: 'users-001-create',
    up: `
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `,
  },
];

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  created_at: string;
}

const toUser = (row: UserRow): User => ({ id: row.id, email: row.email, createdAt: row.created_at });

export class SqliteUserRepository implements UserRepository {
  constructor(private readonly db: Db) {}

  findByEmail(email: string): UserWithPassword | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
    return row && { ...toUser(row), passwordHash: row.password_hash };
  }

  findById(id: number): User | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row && toUser(row);
  }

  create(email: string, passwordHash: string): User {
    const row = this.db
      .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?) RETURNING *')
      .get(email, passwordHash) as UserRow;
    return toUser(row);
  }
}
