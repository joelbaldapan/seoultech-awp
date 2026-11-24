import type { z } from 'zod';
import { BadRequestError, type FieldErrors } from './errors.ts';

/**
 * Parses untrusted input against a schema. On failure it throws a 400 whose `fields`
 * map tells the client which input to fix, so forms can show the message next to it.
 */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || 'input';
    fields[key] ??= issue.message;
  }
  const first = Object.values(fields)[0];
  throw new BadRequestError(first ?? 'Some of the information you sent is not valid.', fields);
}

export function parseId(raw: unknown): number {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new BadRequestError('That id is not valid.');
  }
  return id;
}
