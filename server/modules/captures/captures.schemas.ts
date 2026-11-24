import { z } from 'zod';
import { bothOrNeither, latitude, longitude, optionalText } from '../../core/http/schemas.ts';

const text = z
  .string({ error: 'Add the text from the sign.' })
  .trim()
  .min(1, 'Add the text from the sign.')
  .max(500, 'Keep the sign text under 500 characters.');

const placeLabel = optionalText(80, 'Keep the place name under 80 characters.');

const PIN_MESSAGE = { message: 'Send both latitude and longitude, or neither.', path: ['lat'] };

export const CreateCaptureSchema = z
  .object({ text, placeLabel, lat: latitude, lng: longitude })
  .refine(bothOrNeither, PIN_MESSAGE);

export const UpdateCaptureSchema = z
  .object({ text: text.optional(), placeLabel, lat: latitude, lng: longitude })
  .refine(bothOrNeither, PIN_MESSAGE)
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Send at least one field to change.',
  });
