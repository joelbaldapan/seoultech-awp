import { ConflictError, NotFoundError } from '../../core/http/errors.ts';
import type { CaptureService } from '../captures/captures.service.ts';
import type { Card, CardFilter, CardRepository, Schedule } from './cards.repository.ts';

export interface CreateCardInput {
  captureId: number;
  term: string;
  meaning: string;
  sourceId?: string | null | undefined;
}

const CARD_NOT_FOUND = 'We could not find that word in your collection.';

export class CardService {
  constructor(
    private readonly cards: CardRepository,
    private readonly captures: CaptureService,
  ) {}

  list(ownerId: number, filter: CardFilter): Card[] {
    if (filter.captureId !== undefined) this.captures.get(ownerId, filter.captureId);
    return this.cards.list(ownerId, filter);
  }

  get(ownerId: number, id: number): Card {
    const card = this.cards.find(ownerId, id);
    if (!card) throw new NotFoundError(CARD_NOT_FOUND);
    return card;
  }

  create(ownerId: number, input: CreateCardInput): Card {
    // The capture must belong to the same person; this throws 404 otherwise.
    this.captures.get(ownerId, input.captureId);
    this.assertNewTerm(ownerId, input.term);
    return this.cards.create(ownerId, { ...input, sourceId: input.sourceId ?? null });
  }

  update(ownerId: number, id: number, patch: { term?: string | undefined; meaning?: string | undefined }): Card {
    if (patch.term !== undefined) this.assertNewTerm(ownerId, patch.term, id);
    const card = this.cards.updateText(ownerId, id, patch);
    if (!card) throw new NotFoundError(CARD_NOT_FOUND);
    return card;
  }

  delete(ownerId: number, id: number): void {
    if (!this.cards.delete(ownerId, id)) throw new NotFoundError(CARD_NOT_FOUND);
  }

  saveSchedule(ownerId: number, id: number, schedule: Schedule): Card {
    const card = this.cards.saveSchedule(ownerId, id, schedule);
    if (!card) throw new NotFoundError(CARD_NOT_FOUND);
    return card;
  }

  dueCards(ownerId: number, now: Date): Card[] {
    return this.cards.list(ownerId, { dueBefore: now.toISOString() });
  }

  counts(ownerId: number, now: Date) {
    return this.cards.counts(ownerId, now.toISOString());
  }

  private assertNewTerm(ownerId: number, term: string, exceptId?: number): void {
    const existing = this.cards.findByTerm(ownerId, term);
    if (existing && existing.id !== exceptId) {
      throw new ConflictError(`"${term}" is already in your words, from ${existing.place.label ?? 'another sign'}.`);
    }
  }
}
