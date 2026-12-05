import { z } from 'zod';
import { toIsoDate } from './iso-date';
import { ORDER_STATUSES } from './order-status';

export const PRODUCT_NAME_MAX_LENGTH = 120;
/** Sanity cap to keep absurd values out of the database; not a business rule. */
export const QUANTITY_MAX = 1_000_000;
export const PAGE_LIMIT_DEFAULT = 20;
export const PAGE_LIMIT_MAX = 100;

/**
 * Sortable fields. Direction is fixed per field:
 * - dueDate: ascending (most urgent first)
 * - createdAt: descending (newest first)
 * Sorting by priority score is deferred: the score is computed per row, so it can't
 * order rows across pages without repeating the formula in SQL.
 */
export const ORDER_SORT_FIELDS = ['dueDate', 'createdAt'] as const;
export type OrderSortField = (typeof ORDER_SORT_FIELDS)[number];

export const orderStatusSchema = z.enum(ORDER_STATUSES);

/**
 * Bodies are strict: unknown keys (e.g. `status` on create) are rejected, not silently
 * dropped. New orders always start as `pending`.
 *
 * `dueDate` is checked for shape and calendar validity only (2026-02-30 fails).
 * "Not in the past" depends on the current date, so the server enforces it with an
 * explicit `now` argument to keep this schema deterministic.
 */
export const createOrderSchema = z.strictObject({
  productName: z
    .string()
    .trim()
    .min(1, 'Product name is required')
    .max(
      PRODUCT_NAME_MAX_LENGTH,
      `Product name must be at most ${PRODUCT_NAME_MAX_LENGTH} characters`,
    ),
  // No coercion: JSON carries real numbers, so a string here is a client bug.
  quantity: z
    .number('Quantity must be a number')
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0')
    .max(QUANTITY_MAX, `Quantity must be at most ${QUANTITY_MAX.toLocaleString('en-US')}`),
  dueDate: z.iso.date('Due date must be a valid date in YYYY-MM-DD format'),
});

export const DUE_DATE_PAST_MESSAGE = 'Due date cannot be in the past';

/**
 * The "not in the past" rule for new orders, kept out of createOrderSchema because it depends on
 * the current date; callers pass `now` so the result stays deterministic. The server enforces it,
 * and the client runs it before sending so every field error shows at once.
 *
 * Today counts as valid. Plain string comparison is safe because zero-padded YYYY-MM-DD sorts in
 * date order; "today" is the UTC date, as everywhere else in the app.
 */
export function isDueDateInPast(dueDate: string, now: Date): boolean {
  return dueDate < toIsoDate(now);
}

export const updateOrderStatusSchema = z.strictObject({
  status: orderStatusSchema,
});

export const orderIdParamsSchema = z.object({
  id: z.uuid('Order id must be a valid UUID'),
});

/**
 * Query strings are always text, so numbers are coerced. Not strict: unknown query
 * params (cache busters, tracking) are ignored rather than rejected.
 */
export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(PAGE_LIMIT_MAX).default(PAGE_LIMIT_DEFAULT),
  status: orderStatusSchema.optional(),
  sort: z.enum(ORDER_SORT_FIELDS).default('dueDate'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type OrderIdParams = z.infer<typeof orderIdParamsSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
