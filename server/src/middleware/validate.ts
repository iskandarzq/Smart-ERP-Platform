// Request validation at the edge, before any controller runs.
//
// Express 5 makes `req.query` a read-only getter, so parsed values can't be written back onto
// the request. All parsed parts (params, query, body) go to `res.locals.validated` instead and
// `req.*` keeps the raw input. One place to read from means a controller never has to remember
// which parts were replaced and which weren't.
//
// Usage (one validate() per route, since each call replaces res.locals.validated):
//
//   const listSchemas = { query: listOrdersQuerySchema };
//   router.get('/', validate(listSchemas), list);
//
//   const list: ValidatedHandler<typeof listSchemas> = async (_req, res) => {
//     const { query } = res.locals.validated; // typed as ListOrdersQuery
//   };
import type { RequestHandler, Request } from 'express';
import type { z } from 'zod';
import type { ApiErrorDetail } from '@smart-erp/shared';
import { ValidationError } from '../common/errors';

export interface RequestSchemas {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
}

/** The parsed output for each part that has a schema, e.g. `{ query: ListOrdersQuery }`. */
export type Validated<S extends RequestSchemas> = {
  [K in keyof S]: S[K] extends z.ZodType ? z.output<S[K]> : never;
};

export interface ValidatedLocals<S extends RequestSchemas> {
  validated: Validated<S>;
}

/**
 * A handler that runs after `validate(schemas)`. Params and query keep Express's default types
 * (they stay raw), the raw body is `unknown`, and `res.locals.validated` carries the parsed data.
 * validate() returns this same type, so Express infers one consistent handler type for the
 * route and no casts are needed.
 */
export type ValidatedHandler<S extends RequestSchemas> = RequestHandler<
  Request['params'],
  unknown,
  unknown,
  Request['query'],
  ValidatedLocals<S>
>;

/** Checked in this order, so details read in URL-then-body order. */
const REQUEST_PARTS = ['params', 'query', 'body'] as const;

/**
 * Paths have no `body.`/`query.` prefix, so `quantity` matches the form field's name directly.
 * Root-level issues (e.g. an unrecognised key on a strict object) have an empty path.
 */
function toErrorDetails(error: z.ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

/**
 * Parses every part that has a schema and reports all problems from all parts in one 400,
 * so a form can show every invalid field at once instead of one per round trip.
 */
export function validate<S extends RequestSchemas>(schemas: S): ValidatedHandler<S> {
  return (req, res, next) => {
    const validated: Partial<Record<keyof RequestSchemas, unknown>> = {};
    const details: ApiErrorDetail[] = [];

    for (const part of REQUEST_PARTS) {
      const schema = schemas[part];
      if (!schema) {
        continue;
      }
      const result = schema.safeParse(req[part]);
      if (result.success) {
        validated[part] = result.data;
      } else {
        details.push(...toErrorDetails(result.error));
      }
    }

    if (details.length > 0) {
      next(new ValidationError(details));
      return;
    }
    // Safe: `validated` holds exactly the parsed output of each schema in S.
    res.locals.validated = validated as Validated<S>;
    next();
  };
}
