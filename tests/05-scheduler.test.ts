import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sm2Scheduler } from '../server/modules/reviews/scheduling/sm2Scheduler.ts';

const scheduler = new Sm2Scheduler();
const now = new Date('2026-12-01T09:00:00.000Z');
const fresh = { ease: 2.5, intervalDays: 0, repetitions: 0, dueAt: now.toISOString() };

test('"again" brings a word back in ten minutes and resets its streak', () => {
  const next = scheduler.next({ ...fresh, repetitions: 4, intervalDays: 20 }, 'again', now);
  assert.equal(next.repetitions, 0);
  assert.equal(new Date(next.dueAt).getTime() - now.getTime(), 10 * 60 * 1000);
  assert.ok(next.ease < 2.5);
});

test('"good" follows the 1 day, 6 days, then interval × ease pattern', () => {
  const first = scheduler.next(fresh, 'good', now);
  const second = scheduler.next(first, 'good', now);
  const third = scheduler.next(second, 'good', now);
  assert.equal(first.intervalDays, 1);
  assert.equal(second.intervalDays, 6);
  assert.equal(third.intervalDays, Math.round(6 * third.ease * 100) / 100);
});

test('easier answers wait longer, and ease never drops below 1.3', () => {
  const hard = scheduler.next(fresh, 'hard', now);
  const good = scheduler.next(fresh, 'good', now);
  const easy = scheduler.next(fresh, 'easy', now);
  assert.ok(hard.intervalDays <= good.intervalDays && good.intervalDays < easy.intervalDays);

  let state = fresh;
  for (let i = 0; i < 20; i++) state = scheduler.next(state, 'again', now);
  assert.equal(state.ease, 1.3);
});
