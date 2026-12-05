// How orders are shown to people. The API sends codes (`in_progress`) and ISO dates; turning them
// into labels and readable dates is a presentation concern, so it lives in the client only.
import type { OrderStatus } from '@smart-erp/shared';

export const ORDER_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
};

/**
 * `timeZone: 'UTC'` is essential: due dates are UTC calendar dates, and formatting midnight UTC
 * in a timezone west of UTC would show the previous day.
 */
const dueDateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

/** `2026-12-05` → `5 Dec 2026`. */
export function formatDueDate(isoDate: string): string {
  return dueDateFormat.format(Date.parse(`${isoDate}T00:00:00Z`));
}

/** `10000` → `10,000`. */
export function formatQuantity(quantity: number): string {
  return quantity.toLocaleString('en-US');
}
