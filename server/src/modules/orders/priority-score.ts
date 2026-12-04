// Rule-based priority heuristic (the brief's mock "AI" score). A pure function of the order and
// `now`: no clock, no I/O, so the same inputs always give the same score and tests need no mocks.
import { daysBetween, QUANTITY_MAX, toIsoDate } from '@smart-erp/shared';
import type { Order } from './order';

/** Orders due this many days out or more get no urgency points. */
const URGENCY_HORIZON_DAYS = 30;
/** The due date dominates: a small order due today outranks a huge one due next month. */
const URGENCY_WEIGHT = 0.7;
const QUANTITY_WEIGHT = 0.3;
const MAX_SCORE = 100;

/** Divisor that maps log10(QUANTITY_MAX) to 1, so the largest allowed order scores full points. */
const LOG_QUANTITY_MAX = Math.log10(QUANTITY_MAX);

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Priority score, an integer 0–100 (higher = more urgent):
 *
 *   daysUntilDue = dueDate − today (UTC calendar days; negative = overdue)
 *   urgency      = clamp(1 − daysUntilDue / 30, 0, 1)   overdue and due today = 1, 30+ days = 0
 *   qtyScore     = log10(quantity) / log10(QUANTITY_MAX)   1 → 0, 1,000 → 0.5, 1,000,000 → 1
 *   score        = round(100 × (0.7 × urgency + 0.3 × qtyScore))
 *
 * Completed orders score 0: no work is left, whatever their due date.
 * Overdue is capped at full urgency so the score stays within 0–100.
 * Quantity uses a log scale because a linear one against 1,000,000 would put every realistic
 * order near 0; with log10, 10 vs 10,000 units still makes a visible difference.
 *
 * Takes only the fields it reads, so callers and tests don't need a whole Order.
 */
export function calculatePriority(
  order: Pick<Order, 'quantity' | 'dueDate' | 'status'>,
  now: Date,
): number {
  if (order.status === 'completed') {
    return 0;
  }

  const daysUntilDue = daysBetween(toIsoDate(now), order.dueDate);
  const urgency = clamp(1 - daysUntilDue / URGENCY_HORIZON_DAYS, 0, 1);
  // quantity ≥ 1 is guaranteed by the schema and the CHECK constraint; clamp anyway so a bad
  // value can never push the score outside 0–100.
  const quantityScore = clamp(Math.log10(order.quantity) / LOG_QUANTITY_MAX, 0, 1);

  return Math.round(MAX_SCORE * (URGENCY_WEIGHT * urgency + QUANTITY_WEIGHT * quantityScore));
}
