import type { Db } from '../../db/database.ts';
import type { Migration } from '../../db/migrator.ts';
import { type Highlight, highlightFrom } from '../captures/captures.repository.ts';

/** Spaced-repetition state. Written by the reviews module through CardService.saveSchedule. */
export interface Schedule {
  ease: number;
  intervalDays: number;
  repetitions: number;
  dueAt: string;
}

export interface Card extends Schedule {
  id: number;
  captureId: number;
  term: string;
  meaning: string;
  sourceId: string | null;
  createdAt: string;
  /** Where the word was found, copied from its capture for the map and the review screen. */
  place: {
    label: string | null;
    lat: number | null;
    lng: number | null;
    signText: string;
    hasImage: boolean;
    highlight: Highlight | null;
  };
}

export interface NewCard {
  captureId: number;
  term: string;
  meaning: string;
  sourceId: string | null;
}

export interface CardFilter {
  captureId?: number | undefined;
  dueBefore?: string | undefined;
}

export interface CardRepository {
  list(ownerId: number, filter: CardFilter): Card[];
  find(ownerId: number, id: number): Card | undefined;
  findByTerm(ownerId: number, term: string): Card | undefined;
  create(ownerId: number, card: NewCard): Card;
  updateText(ownerId: number, id: number, patch: { term?: string | undefined; meaning?: string | undefined }): Card | undefined;
  saveSchedule(ownerId: number, id: number, schedule: Schedule): Card | undefined;
  delete(ownerId: number, id: number): boolean;
  counts(ownerId: number, now: string): { total: number; due: number };
}

export const cardMigrations: readonly Migration[] = [
  {
    id: 'cards-001-create',
    up: `
      CREATE TABLE cards (
        id INTEGER PRIMARY KEY,
        owner_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        capture_id INTEGER NOT NULL REFERENCES captures (id) ON DELETE CASCADE,
        term TEXT NOT NULL,
        meaning TEXT NOT NULL,
        source_id TEXT,
        ease REAL NOT NULL DEFAULT 2.5,
        interval_days REAL NOT NULL DEFAULT 0,
        repetitions INTEGER NOT NULL DEFAULT 0,
        due_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        UNIQUE (owner_id, term)
      );
      CREATE INDEX cards_owner_due ON cards (owner_id, due_at);
      CREATE INDEX cards_capture ON cards (capture_id);
    `,
  },
];

interface CardRow {
  id: number;
  capture_id: number;
  term: string;
  meaning: string;
  source_id: string | null;
  ease: number;
  interval_days: number;
  repetitions: number;
  due_at: string;
  created_at: string;
  place_label: string | null;
  lat: number | null;
  lng: number | null;
  sign_text: string;
  image_file: string | null;
  highlight_x: number | null;
  highlight_y: number | null;
  highlight_w: number | null;
  highlight_h: number | null;
}

const SELECT_CARD = `
  SELECT cards.*, captures.place_label, captures.lat, captures.lng,
         captures.text AS sign_text, captures.image_file,
         captures.highlight_x, captures.highlight_y, captures.highlight_w, captures.highlight_h
  FROM cards JOIN captures ON captures.id = cards.capture_id
`;

const toCard = (row: CardRow): Card => ({
  id: row.id,
  captureId: row.capture_id,
  term: row.term,
  meaning: row.meaning,
  sourceId: row.source_id,
  ease: row.ease,
  intervalDays: row.interval_days,
  repetitions: row.repetitions,
  dueAt: row.due_at,
  createdAt: row.created_at,
  place: {
    label: row.place_label,
    lat: row.lat,
    lng: row.lng,
    signText: row.sign_text,
    hasImage: row.image_file !== null,
    highlight: highlightFrom(row),
  },
});

export class SqliteCardRepository implements CardRepository {
  constructor(private readonly db: Db) {}

  list(ownerId: number, filter: CardFilter): Card[] {
    const rows = this.db
      .prepare(
        `${SELECT_CARD}
         WHERE cards.owner_id = ?
           AND (? IS NULL OR cards.capture_id = ?)
           AND (? IS NULL OR cards.due_at <= ?)
         ORDER BY cards.due_at ASC, cards.id ASC`,
      )
      .all(ownerId, filter.captureId ?? null, filter.captureId ?? null, filter.dueBefore ?? null, filter.dueBefore ?? null) as CardRow[];
    return rows.map(toCard);
  }

  find(ownerId: number, id: number): Card | undefined {
    const row = this.db.prepare(`${SELECT_CARD} WHERE cards.id = ? AND cards.owner_id = ?`).get(id, ownerId) as CardRow | undefined;
    return row && toCard(row);
  }

  findByTerm(ownerId: number, term: string): Card | undefined {
    const row = this.db.prepare(`${SELECT_CARD} WHERE cards.term = ? AND cards.owner_id = ?`).get(term, ownerId) as CardRow | undefined;
    return row && toCard(row);
  }

  create(ownerId: number, card: NewCard): Card {
    const { id } = this.db
      .prepare('INSERT INTO cards (owner_id, capture_id, term, meaning, source_id) VALUES (?, ?, ?, ?, ?) RETURNING id')
      .get(ownerId, card.captureId, card.term, card.meaning, card.sourceId) as { id: number };
    return this.find(ownerId, id)!;
  }

  updateText(ownerId: number, id: number, patch: { term?: string | undefined; meaning?: string | undefined }): Card | undefined {
    const result = this.db
      .prepare('UPDATE cards SET term = COALESCE(?, term), meaning = COALESCE(?, meaning) WHERE id = ? AND owner_id = ?')
      .run(patch.term ?? null, patch.meaning ?? null, id, ownerId);
    return result.changes === 0 ? undefined : this.find(ownerId, id);
  }

  saveSchedule(ownerId: number, id: number, schedule: Schedule): Card | undefined {
    const result = this.db
      .prepare('UPDATE cards SET ease = ?, interval_days = ?, repetitions = ?, due_at = ? WHERE id = ? AND owner_id = ?')
      .run(schedule.ease, schedule.intervalDays, schedule.repetitions, schedule.dueAt, id, ownerId);
    return result.changes === 0 ? undefined : this.find(ownerId, id);
  }

  delete(ownerId: number, id: number): boolean {
    return this.db.prepare('DELETE FROM cards WHERE id = ? AND owner_id = ?').run(id, ownerId).changes > 0;
  }

  counts(ownerId: number, now: string): { total: number; due: number } {
    return this.db
      .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(due_at <= ?), 0) AS due FROM cards WHERE owner_id = ?')
      .get(now, ownerId) as { total: number; due: number };
  }
}
