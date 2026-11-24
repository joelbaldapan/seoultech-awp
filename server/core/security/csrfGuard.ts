import type { RequestHandler } from 'express';
import { ForbiddenError } from '../http/errors.ts';

export const CSRF_HEADER = 'x-requested-with';
export const CSRF_HEADER_VALUE = 'signpost';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Requests that change data must carry a custom header. A cross-site form or image tag
 * cannot set one, and a cross-site fetch() that sets one needs a CORS preflight this
 * server never approves, so a forged request from another site is rejected here.
 */
export const csrfGuard: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method) || req.get(CSRF_HEADER) === CSRF_HEADER_VALUE) {
    next();
    return;
  }
  next(new ForbiddenError('This request is missing its security header. Reload the page and try again.'));
};
