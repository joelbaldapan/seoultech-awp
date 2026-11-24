import type { Schedule } from '../../cards/cards.repository.ts';
import type { Grade, Scheduler } from './Scheduler.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const RELEARN_DAYS = 10 / (24 * 60);
const MIN_EASE = 1.3;

/** SM-2 quality scores for each button. */
const QUALITY: Record<Grade, number> = { again: 1, hard: 3, good: 4, easy: 5 };

/** First two intervals in days, before the ease factor takes over. */
const FIRST_INTERVALS: Record<Exclude<Grade, 'again'>, [number, number]> = {
  hard: [1, 3],
  good: [1, 6],
  easy: [3, 8],
};

/**
 * SuperMemo-2 (Wozniak, 1990) with four buttons. "Again" brings the word back in ten
 * minutes; the other grades lengthen the interval by the card's ease factor, which
 * itself drifts up for easy words and down for hard ones.
 */
export class Sm2Scheduler implements Scheduler {
  readonly id = 'sm2';

  next(current: Schedule, grade: Grade, now: Date): Schedule {
    const quality = QUALITY[grade];
    const ease = Math.max(MIN_EASE, current.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

    if (grade === 'again') {
      return { ease, intervalDays: RELEARN_DAYS, repetitions: 0, dueAt: this.addDays(now, RELEARN_DAYS) };
    }

    let intervalDays: number;
    if (current.repetitions < 2) {
      intervalDays = FIRST_INTERVALS[grade][current.repetitions]!;
    } else if (grade === 'hard') {
      intervalDays = current.intervalDays * 1.2;
    } else if (grade === 'good') {
      intervalDays = current.intervalDays * ease;
    } else {
      intervalDays = current.intervalDays * ease * 1.3;
    }

    intervalDays = Math.round(intervalDays * 100) / 100;
    return { ease, intervalDays, repetitions: current.repetitions + 1, dueAt: this.addDays(now, intervalDays) };
  }

  private addDays(now: Date, days: number): string {
    return new Date(now.getTime() + days * DAY_MS).toISOString();
  }
}
