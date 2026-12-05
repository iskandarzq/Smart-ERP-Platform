// Turns field-level problems into one message per form field. Client-side Zod issues and the
// server's `details` both arrive as { path, message } lists, so both go through this one function
// and end up in the same place on the form.
import type { ApiErrorDetail } from '@smart-erp/shared';

/**
 * The part of a ZodError this module reads. Typed structurally so the client doesn't import zod
 * directly: zod is a dependency of shared/, not of the client.
 */
interface IssueList {
  issues: readonly { path: readonly PropertyKey[]; message: string }[];
}

export type FieldErrors<F extends string> = Partial<Record<F, string>>;

export interface SortedErrors<F extends string> {
  /** First message per known field, shown next to that field. */
  fieldErrors: FieldErrors<F>;
  /** Problems that match no field (e.g. a root-level issue), shown as a general message. */
  otherErrors: string[];
}

/** Same mapping as the server's validate.ts: a dot-joined path such as "quantity". */
export function zodIssuesToDetails(error: IssueList): ApiErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

export function toFieldErrors<F extends string>(
  details: readonly ApiErrorDetail[],
  fields: readonly F[],
): SortedErrors<F> {
  const fieldErrors: FieldErrors<F> = {};
  const otherErrors: string[] = [];
  const isField = (path: string): path is F => (fields as readonly string[]).includes(path);

  for (const { path, message } of details) {
    if (!isField(path)) {
      otherErrors.push(message);
    } else if (fieldErrors[path] === undefined) {
      // Keep the first message: it's the most basic problem (e.g. "must be a number" before
      // "must be at most …").
      fieldErrors[path] = message;
    }
  }
  return { fieldErrors, otherErrors };
}
