import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { UnauthorizedError } from '../../core/http/errors.ts';
import { parseInput } from '../../core/http/validation.ts';
import { currentUserId, requireAuth } from '../../core/security/requireAuth.ts';
import { SESSION_COOKIE } from '../../core/session/sessionCookie.ts';
import { LoginSchema, RegisterSchema } from './auth.schemas.ts';
import type { AuthService } from './auth.service.ts';

export function createAuthRouter(auth: AuthService): Router {
  const router = Router();

  const attemptLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { message: 'Too many attempts from this network. Wait 15 minutes and try again.' } },
  });

  router.post('/register', attemptLimiter, async (req, res) => {
    const input = parseInput(RegisterSchema, req.body);
    const user = await auth.register(input.email, input.password);
    await startSession(req, user.id);
    res.status(201).json({ user });
  });

  router.post('/login', attemptLimiter, async (req, res) => {
    const input = parseInput(LoginSchema, req.body);
    const user = await auth.login(input.email, input.password);
    await startSession(req, user.id);
    res.json({ user });
  });

  router.post('/logout', async (req, res) => {
    await new Promise<void>((resolve, reject) => req.session.destroy((err) => (err ? reject(err) : resolve())));
    res.clearCookie(SESSION_COOKIE);
    res.json({ signedOut: true });
  });

  router.get('/me', requireAuth, (req, res) => {
    const user = auth.findUser(currentUserId(req));
    if (!user) throw new UnauthorizedError();
    res.json({ user });
  });

  return router;
}

/** A fresh session id on every sign-in, so a session id planted before login is useless. */
function startSession(req: Request, userId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenerateError) => {
      if (regenerateError) return reject(regenerateError);
      req.session.userId = userId;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}
