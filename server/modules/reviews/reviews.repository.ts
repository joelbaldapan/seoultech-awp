import type { Db } from '../../db/database.ts';
import type { Migration } from '../../db/migrator.ts';
import type { Grade } from './scheduling/Scheduler.ts';

export interface Review {
  id: number;
  cardId: number;
  grade: Grade;
  intervalDays: number;
  lat: number | null;
  lng: number | null;
  reviewedAt: string;
}

export interface NewReview {
  cardId: number;
  grade: Grade;
  intervalDays: number;
  lat: number | null;
  lng: number | null;
}

export interface ReviewRepository {
  create(ownerId: number, review: NewReview): Review;
  recent(ownerId: number, limit: number): Review[];
  countSince(ownerId: number, since: string): number;
}

export const reviewMigrations: readonly Migration[] = [
  {
    id: 'reviews-001-create',
    up: `
      CREATE TABLE reviews (
        id INTEGER PRIMARY KEY,
        owner_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        card_id INTEGER NOT NULL REFERENCES cards (id) ON DELETE CASCADE,
        grade TEXT NOT NULL CHECK (grade IN ('again', 'hard', 'good', 'easy')),
        interval_days REAL NOT NULL,
        lat REAL,
        lng REAL,
        reviewed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX reviews_owner_time ON reviews (owner_id, reviewed_at DESC);
    `,
  },
];

interface ReviewRow {
  id: number;
  card_id: number;
  grade: Grade;
  interval_days: number;
  lat: number | null;
  lng: number | null;
  reviewed_at: string;
}

const toReview = (row: ReviewRow): Review => ({
  id: row.id,
  cardId: row.card_id,
  grade: row.grade,
  intervalDays: row.interval_days,
  lat: row.lat,
  lng: row.lng,
  reviewedAt: row.reviewed_at,
});

export class SqliteReviewRepository implements ReviewRepository {
  constructor(private readonly db: Db) {}

  create(ownerId: number, review: NewReview): Review {
    const row = this.db
      .prepare('INSERT INTO reviews (owner_id, card_id, grade, interval_days, lat, lng) VALUES (?, ?, ?, ?, ?, ?) RETURNING *')
      .get(ownerId, review.cardId, review.grade, review.intervalDays, review.lat, review.lng) as ReviewRow;
    return toReview(row);
  }

  recent(ownerId: number, limit: number): Review[] {
    const rows = this.db
      .prepare('SELECT * FROM reviews WHERE owner_id = ? ORDER BY reviewed_at DESC, id DESC LIMIT ?')
      .all(ownerId, limit) as ReviewRow[];
    return rows.map(toReview);
  }

  countSince(ownerId: number, since: string): number {
    const row = this.db.prepare('SELECT COUNT(*) AS total FROM reviews WHERE owner_id = ? AND reviewed_at >= ?').get(ownerId, since) as { total: number };
    return row.total;
  }
}
