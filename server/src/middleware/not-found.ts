import type { RequestHandler } from 'express';
import { NotFoundError } from '../common/errors';

/**
 * Mounted after every router: anything reaching it matched no route. Forwards to the error
 * handler so unknown routes get the same `{ error }` body as every other failure.
 */
export const notFound: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path} not found`));
};
