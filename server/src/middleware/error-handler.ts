// The last middleware in the pipeline and the only place that turns errors into responses.
// Express 5 forwards rejected promises from async handlers here automatically, so services
// and controllers just throw.
import type { ErrorRequestHandler, Response } from 'express';
import type { ApiErrorBody } from '@smart-erp/shared';
import { AppError, RequestBodyError } from '../common/errors';

/**
 * The parts of a body-parser error we rely on. body-parser builds them with http-errors, which
 * sets `expose: true` only for 4xx errors whose message is safe to show the client.
 */
interface BodyParserClientError {
  type: string;
  status: number;
  message: string;
  expose: true;
}

function isBodyParserClientError(err: unknown): err is BodyParserClientError {
  if (!(err instanceof Error)) {
    return false;
  }
  const candidate = err as Error & Partial<Record<'type' | 'status' | 'expose', unknown>>;
  return (
    typeof candidate.type === 'string' &&
    typeof candidate.status === 'number' &&
    candidate.status >= 400 &&
    candidate.status < 500 &&
    candidate.expose === true
  );
}

/** Friendlier wording for the common cases; other parser errors keep body-parser's message. */
const BODY_PARSER_MESSAGES: Readonly<Record<string, string>> = {
  'entity.parse.failed': 'Request body is not valid JSON',
  'entity.too.large': 'Request body is too large',
};

/**
 * Maps known errors onto the AppError hierarchy so the response logic below has one path.
 * Returns null for anything unexpected, which becomes a 500.
 */
function toAppError(err: unknown): AppError | null {
  if (err instanceof AppError) {
    return err;
  }
  if (isBodyParserClientError(err)) {
    return new RequestBodyError(err.status, BODY_PARSER_MESSAGES[err.type] ?? err.message);
  }
  return null;
}

function sendError(res: Response, statusCode: number, error: ApiErrorBody['error']): void {
  const body: ApiErrorBody = { error };
  res.status(statusCode).json(body);
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  // Headers already went out (e.g. failure mid-stream): only Express can end the response now.
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = toAppError(err);
  if (appError) {
    sendError(res, appError.statusCode, {
      code: appError.code,
      message: appError.message,
      ...(appError.details.length > 0 && { details: appError.details }),
    });
    return;
  }

  // Unexpected: log everything server-side, reveal nothing (stack, SQL, paths) to the client.
  console.error(err);
  sendError(res, 500, { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' });
};
