import type { Schedule } from '../../cards/cards.repository.ts';

export const GRADES = ['again', 'hard', 'good', 'easy'] as const;
export type Grade = (typeof GRADES)[number];

export interface Scheduler {
  readonly id: string;
  next(current: Schedule, grade: Grade, now: Date): Schedule;
}
