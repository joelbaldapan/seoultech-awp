import { z } from 'zod';

const email = z
  .string({ error: 'Enter your email address.' })
  .trim()
  .toLowerCase()
  .min(1, 'Enter your email address.')
  .max(254, 'That email address is too long.')
  .pipe(z.email({ error: 'Enter a valid email address, like you@example.com.' }));

export const RegisterSchema = z.object({
  email,
  password: z
    .string({ error: 'Choose a password.' })
    .min(8, 'Use at least 8 characters for your password.')
    .max(72, 'Use 72 characters or fewer for your password.'),
});

export const LoginSchema = z.object({
  email: z.string({ error: 'Enter your email address.' }).trim().toLowerCase().min(1, 'Enter your email address.'),
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.'),
});
