import type { Db } from '../../db/database.ts';
import type { Migration } from '../../db/migrator.ts';

export interface Capture {
  id: number;
  text: string;
  placeLabel: string | null;
  lat: number | null;
  lng: number | null;
  hasImage: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CaptureWithImage extends Capture {
  imageFile: string | null;
}

export interface NewCapture {
  text: string;
  placeLabel: string | null;
  lat: number | null;
  lng: number | null;
  imageFile: string | null;
}

export type CapturePatch = Partial<Pick<NewCapture, 'text' | 'placeLabel' | 'lat' | 'lng'>>;

/** Every method takes the owner's id; a capture owned by someone else is never returned or changed. */
export interface CaptureRepository {
  list(ownerId: number, page: { limit: number; offset: number }): Capture[];
  count(ownerId: number): number;
  find(ownerId: number, id: number): CaptureWithImage | undefined;
  create(ownerId: number, capture: NewCapture): Capture;
  update(ownerId: number, id: number, patch: CapturePatch): Capture | undefined;
  delete(ownerId: number, id: number): CaptureWithImage | undefined;
}

export const captureMigrations: readonly Migration[] = [
  {
    id: 'captures-001-create',
    up: `
      CREATE TABLE captures (
        id INTEGER PRIMARY KEY,
        owner_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        place_label TEXT,
        lat REAL,
        lng REAL,
        image_file TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX captures_owner_created ON captures (owner_id, created_at DESC);
    `,
  },
];

interface CaptureRow {
  id: number;
  owner_id: number;
  text: string;
  place_label: string | null;
  lat: number | null;
  lng: number | null;
  image_file: string | null;
  created_at: string;
  updated_at: string;
}

const toCapture = (row: CaptureRow): CaptureWithImage => ({
  id: row.id,
  text: row.text,
  placeLabel: row.place_label,
  lat: row.lat,
  lng: row.lng,
  hasImage: row.image_file !== null,
  imageFile: row.image_file,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const withoutImage = ({ imageFile: _imageFile, ...capture }: CaptureWithImage): Capture => capture;

export class SqliteCaptureRepository implements CaptureRepository {
  constructor(private readonly db: Db) {}

  list(ownerId: number, page: { limit: number; offset: number }): Capture[] {
    const rows = this.db
      .prepare('SELECT * FROM captures WHERE owner_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?')
      .all(ownerId, page.limit, page.offset) as CaptureRow[];
    return rows.map((row) => withoutImage(toCapture(row)));
  }

  count(ownerId: number): number {
    const row = this.db.prepare('SELECT COUNT(*) AS total FROM captures WHERE owner_id = ?').get(ownerId) as { total: number };
    return row.total;
  }

  find(ownerId: number, id: number): CaptureWithImage | undefined {
    const row = this.db.prepare('SELECT * FROM captures WHERE id = ? AND owner_id = ?').get(id, ownerId) as CaptureRow | undefined;
    return row && toCapture(row);
  }

  create(ownerId: number, capture: NewCapture): Capture {
    const row = this.db
      .prepare(
        `INSERT INTO captures (owner_id, text, place_label, lat, lng, image_file)
         VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
      )
      .get(ownerId, capture.text, capture.placeLabel, capture.lat, capture.lng, capture.imageFile) as CaptureRow;
    return withoutImage(toCapture(row));
  }

  update(ownerId: number, id: number, patch: CapturePatch): Capture | undefined {
    const has = (value: unknown) => (value === undefined ? 0 : 1);
    const row = this.db
      .prepare(
        `UPDATE captures SET
           text        = CASE WHEN ? THEN ? ELSE text END,
           place_label = CASE WHEN ? THEN ? ELSE place_label END,
           lat         = CASE WHEN ? THEN ? ELSE lat END,
           lng         = CASE WHEN ? THEN ? ELSE lng END,
           updated_at  = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ? AND owner_id = ?
         RETURNING *`,
      )
      .get(
        has(patch.text), patch.text ?? null,
        has(patch.placeLabel), patch.placeLabel ?? null,
        has(patch.lat), patch.lat ?? null,
        has(patch.lng), patch.lng ?? null,
        id, ownerId,
      ) as CaptureRow | undefined;
    return row && withoutImage(toCapture(row));
  }

  delete(ownerId: number, id: number): CaptureWithImage | undefined {
    const row = this.db
      .prepare('DELETE FROM captures WHERE id = ? AND owner_id = ? RETURNING *')
      .get(id, ownerId) as CaptureRow | undefined;
    return row && toCapture(row);
  }
}
