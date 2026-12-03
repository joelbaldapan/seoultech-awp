import { z } from 'zod';
import { bothOrNeither, latitude, longitude, optionalText } from '../../core/http/schemas.ts';

const text = z
  .string({ error: 'Add the text from the sign.' })
  .trim()
  .min(1, 'Add the text from the sign.')
  .max(500, 'Keep the sign text under 500 characters.');

const placeLabel = optionalText(80, 'Keep the place name under 80 characters.');

const PIN_MESSAGE = { message: 'Send both latitude and longitude, or neither.', path: ['lat'] };

/** A fraction of the photo's size; multipart forms send it as a string. */
const fraction = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.coerce.number({ error: 'The highlight box must be numbers.' }).min(0, 'The highlight box must lie inside the photo.').max(1, 'The highlight box must lie inside the photo.').optional(),
);

const HIGHLIGHT_KEYS = ['highlightX', 'highlightY', 'highlightWidth', 'highlightHeight'] as const;
type HighlightFields = Partial<Record<(typeof HIGHLIGHT_KEYS)[number], number | undefined>>;

const highlightIsComplete = (value: HighlightFields) => {
  const given = HIGHLIGHT_KEYS.filter((key) => value[key] !== undefined).length;
  return given === 0 || given === HIGHLIGHT_KEYS.length;
};

const highlightFitsPhoto = (value: HighlightFields) =>
  value.highlightX === undefined ||
  (value.highlightWidth! > 0 &&
    value.highlightHeight! > 0 &&
    value.highlightX + value.highlightWidth! <= 1.0001 &&
    value.highlightY! + value.highlightHeight! <= 1.0001);

export const CreateCaptureSchema = z
  .object({
    text,
    placeLabel,
    lat: latitude,
    lng: longitude,
    highlightX: fraction,
    highlightY: fraction,
    highlightWidth: fraction,
    highlightHeight: fraction,
  })
  .refine(bothOrNeither, PIN_MESSAGE)
  .refine(highlightIsComplete, { message: 'Send all four sides of the highlight box, or none.', path: ['highlightX'] })
  .refine(highlightFitsPhoto, { message: 'The highlight box must lie inside the photo.', path: ['highlightX'] })
  .transform(({ highlightX, highlightY, highlightWidth, highlightHeight, ...rest }) => ({
    ...rest,
    highlight:
      highlightX !== undefined ? { x: highlightX, y: highlightY!, width: highlightWidth!, height: highlightHeight! } : undefined,
  }));

export const UpdateCaptureSchema = z
  .object({ text: text.optional(), placeLabel, lat: latitude, lng: longitude })
  .refine(bothOrNeither, PIN_MESSAGE)
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Send at least one field to change.',
  });
