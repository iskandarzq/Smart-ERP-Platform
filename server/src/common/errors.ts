// Domain errors. Services and repositories throw these and never touch `res`; the error
// handler (middleware/error-handler.ts) is the only place that turns them into HTTP responses.
// Each class fixes its own status and code, so a throw site can't pick an inconsistent pair.
import type { ApiErrorDetail, ErrorCode, OrderStatus } from '@smart-erp/shared';

export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: ErrorCode;
  readonly details: ApiErrorDetail[];

  protected constructor(message: string, details: ApiErrorDetail[] = []) {
    super(message);
    // Shows the subclass name in stack traces and logs instead of plain "Error".
    this.name = new.target.name;
    this.details = details;
  }
}

/** Input that fails validation. `details` lists every field-level problem at once. */
export class ValidationError extends AppError {
  readonly statusCode = 400;
  readonly code = 'VALIDATION_ERROR';

  constructor(details: ApiErrorDetail[], message = 'Request validation failed') {
    super(message, details);
  }
}

/**
 * express.json() rejected the body before validation could run: malformed JSON (400), too large
 * (413), unsupported charset or encoding (415), aborted upload (400). Keeps the VALIDATION_ERROR
 * code, since the client fixes it the same way (send a different body), but takes the HTTP
 * status from the parser so it stays accurate.
 */
export class RequestBodyError extends AppError {
  readonly code = 'VALIDATION_ERROR';

  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly code = 'NOT_FOUND';

  constructor(message: string) {
    super(message);
  }
}

/** A status change the transition rules in shared/ don't allow (e.g. completed → pending). */
export class InvalidStatusTransitionError extends AppError {
  readonly statusCode = 409;
  readonly code = 'INVALID_STATUS_TRANSITION';

  constructor(
    readonly from: OrderStatus,
    readonly to: OrderStatus,
  ) {
    super(`Cannot change status from ${from} to ${to}`);
  }
}
