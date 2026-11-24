import { z } from 'zod';

/** Multipart forms send every value as a string; an empty field means "not provided". */
const blankToUndefined = (value: unknown) => (value === '' || value === null ? undefined : value);

export const latitude = z.preprocess(
  blankToUndefined,
  z.coerce.number({ error: 'Latitude must be a number.' }).min(-90, 'Latitude must be between -90 and 90.').max(90, 'Latitude must be between -90 and 90.').optional(),
);

export const longitude = z.preprocess(
  blankToUndefined,
  z.coerce.number({ error: 'Longitude must be a number.' }).min(-180, 'Longitude must be between -180 and 180.').max(180, 'Longitude must be between -180 and 180.').optional(),
);

export const optionalText = (max: number, tooLong: string) =>
  z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() || null : value),
    z.string().max(max, tooLong).nullable().optional(),
  );

export const pagination = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

/** Both coordinates or neither: a pin needs a latitude and a longitude. */
export function bothOrNeither(value: { lat?: number | undefined; lng?: number | undefined }) {
  return (value.lat === undefined) === (value.lng === undefined);
}
