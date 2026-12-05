// The only module that calls fetch. It speaks JSON both ways and turns every failure into an
// ApiError, so callers handle one error type whatever went wrong (HTTP error, network down,
// or a response that isn't the server's JSON).
import type { ApiErrorBody, ApiErrorDetail, ErrorCode } from '@smart-erp/shared';

/** Same-origin path; Vite proxies it to Express in development. */
const API_BASE = '/api';

/**
 * Failures detected in the browser, which the server never sends. Kept out of shared/'s
 * ErrorCode so the API contract doesn't claim the server can return them.
 *
 * - NETWORK_ERROR: the API couldn't be reached. Status 0 means no response arrived at all;
 *   502/503/504 means a proxy in front of the API (Vite in development) answered for it.
 * - INVALID_RESPONSE: a response arrived but isn't the server's JSON.
 * - UNEXPECTED_ERROR: a client-side bug, not a server reply.
 */
export type ClientErrorCode = 'NETWORK_ERROR' | 'INVALID_RESPONSE' | 'UNEXPECTED_ERROR';

/** Statuses a gateway or proxy sends when the API behind it is down or not answering. */
const GATEWAY_ERROR_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when no HTTP response arrived. */
    readonly status: number,
    readonly code: ErrorCode | ClientErrorCode,
    message: string,
    /** Field-level validation problems; `path` matches the form field name (e.g. "quantity"). */
    readonly details: readonly ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Normalises anything caught in a catch block to an ApiError, so UI code always has a code and a
 * message to show. Anything that isn't already an ApiError is a client-side bug, not a server reply.
 */
export function asApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  console.error(error);
  return new ApiError(0, 'UNEXPECTED_ERROR', 'Something went wrong. Please try again.');
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH';
export type QueryParams = Record<string, string | number | undefined>;

export interface RequestOptions {
  method?: HttpMethod;
  /** Sent as JSON. */
  body?: unknown;
  /** Undefined values are left out of the query string. */
  query?: QueryParams;
}

function buildUrl(path: string, query: QueryParams = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  const search = params.toString();
  return `${API_BASE}${path}${search ? `?${search}` : ''}`;
}

/**
 * Structural check of the server's error body. Hand-written rather than a Zod schema: the
 * shape is small and fixed by shared/'s ApiErrorBody.
 */
function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false;
  }
  const { error } = value;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

/** Turns a non-2xx response into an ApiError, whether or not its body is the server's JSON. */
async function toApiError(response: Response): Promise<ApiError> {
  // A body that isn't JSON (e.g. Vite's 502 page when Express is down) is not an error here;
  // it just means the response didn't come from our error handler.
  const body: unknown = await response.json().catch(() => undefined);
  if (isApiErrorBody(body)) {
    const { code, message, details = [] } = body.error;
    return new ApiError(response.status, code, message, details);
  }
  // Most often: Express isn't running and Vite's proxy answers 502 on its behalf.
  if (GATEWAY_ERROR_STATUSES.has(response.status)) {
    return new ApiError(
      response.status,
      'NETWORK_ERROR',
      "The API server isn't responding. Is it running?",
    );
  }
  return new ApiError(
    response.status,
    'INVALID_RESPONSE',
    `Unexpected response from the server (HTTP ${response.status})`,
  );
}

/**
 * Sends one JSON request and resolves with the parsed body typed as T. Rejects only with ApiError.
 *
 * Success bodies are trusted, not re-validated: the server builds them from the same shared
 * types, so a runtime check would cost time without catching anything the compiler doesn't.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query } = options;
  const hasBody = body !== undefined;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: {
        Accept: 'application/json',
        ...(hasBody && { 'Content-Type': 'application/json' }),
      },
      body: hasBody ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only rejects when no response arrived at all: offline, DNS failure, refused connection.
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection.');
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'The server sent a response that is not valid JSON',
    );
  }
}
