import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { HttpError } from './errors.ts';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { message: 'There is no API route at this address.' } });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { message: err.message, fields: err.fields } });
    return;
  }

  if (err instanceof multer.MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({
      error: { message: tooLarge ? 'That photo is too large. Crop it or use one under 4 MB.' : err.message },
    });
    return;
  }

  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { message: 'The request body is not valid JSON.' } });
    return;
  }

  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: { message: 'The request body is too large.' } });
    return;
  }

  console.error(err);
  res.status(500).json({ error: { message: 'Something went wrong on our side. Try again in a moment.' } });
};
