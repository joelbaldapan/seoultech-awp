import type { Coordinates } from '../../core/geo.ts';
import type { CardService } from '../cards/cards.service.ts';
import { dueFirst, nearbyFirst, type QueueOrdering, type QueuedCard } from './queueOrdering.ts';
import type { ReviewRepository } from './reviews.repository.ts';
import { GRADES, type Grade, type Scheduler } from './scheduling/Scheduler.ts';

export type IntervalPreview = Record<Grade, number>;

export interface ReviewQueue {
  ordering: string;
  dueCount: number;
  cards: (QueuedCard & { preview: IntervalPreview })[];
}

export class ReviewService {
  constructor(
    private readonly cards: CardService,
    private readonly reviews: ReviewRepository,
    private readonly scheduler: Scheduler,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  queue(ownerId: number, options: { learner?: Coordinates | undefined; limit: number }): ReviewQueue {
    const now = this.clock();
    const ordering: QueueOrdering = options.learner ? nearbyFirst : dueFirst;
    const due = this.cards.dueCards(ownerId, now);
    const cards = ordering
      .order(due, options.learner)
      .slice(0, options.limit)
      .map((card) => ({ ...card, preview: this.preview(card, now) }));
    return { ordering: ordering.id, dueCount: due.length, cards };
  }

  record(ownerId: number, input: { cardId: number; grade: Grade; learner?: Coordinates | undefined }) {
    const now = this.clock();
    const card = this.cards.get(ownerId, input.cardId);
    const schedule = this.scheduler.next(card, input.grade, now);
    const updated = this.cards.saveSchedule(ownerId, card.id, schedule);
    const review = this.reviews.create(ownerId, {
      cardId: card.id,
      grade: input.grade,
      intervalDays: schedule.intervalDays,
      lat: input.learner?.lat ?? null,
      lng: input.learner?.lng ?? null,
    });
    return { card: updated, review };
  }

  recent(ownerId: number, limit: number) {
    const startOfDay = this.clock();
    startOfDay.setHours(0, 0, 0, 0);
    return { reviews: this.reviews.recent(ownerId, limit), reviewedToday: this.reviews.countSince(ownerId, startOfDay.toISOString()) };
  }

  private preview(card: QueuedCard, now: Date): IntervalPreview {
    return Object.fromEntries(GRADES.map((grade) => [grade, this.scheduler.next(card, grade, now).intervalDays])) as IntervalPreview;
  }
}
