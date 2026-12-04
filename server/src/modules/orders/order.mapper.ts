// Domain → API mapping for orders. Row → domain (`toOrder`) stays in sqlite-order.repository.ts,
// because that file is deliberately the only one that knows the table's column names.
import type { OrderDto } from '@smart-erp/shared';
import type { Order } from './order';
import { calculatePriority } from './priority-score';

/** Adds the computed fields to a stored order. `now` decides "today" for the priority score. */
export function toOrderDto(order: Order, now: Date): OrderDto {
  return { ...order, priorityScore: calculatePriority(order, now) };
}
