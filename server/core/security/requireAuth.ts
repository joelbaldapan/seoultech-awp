import type { Request, RequestHandler } from 'express';
import { UnauthorizedError } from '../http/errors.ts';

declare module 'express-session' {
  interface SessionData {
    userId: number;
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (typeof req.session.userId !== 'number') {
    next(new UnauthorizedError());
    return;
  }
  next();
};

/**
 * The signed-in user's id, taken from the server-side session. Routes use this as the
 * owner for every query; an owner id sent by the browser is never trusted.
 */
export function currentUserId(req: Request): number {
  const userId = req.session.userId;
  if (typeof userId !== 'number') throw new UnauthorizedError();
  return userId;
}
