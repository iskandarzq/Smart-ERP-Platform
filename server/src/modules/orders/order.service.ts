// Business layer for orders. Knows nothing about HTTP (no req/res) or SQL: it receives an
// OrderRepository interface, so unit tests can pass a fake and the storage can change freely.
import {
  canTransitionStatus,
  ORDER_STATUSES,
  toIsoDate,
  type CreateOrderInput,
  type ListOrdersQuery,
  type OrderDto,
  type OrderStatus,
  type PaginatedResponse,
  type UpdateOrderStatusInput,
} from '@smart-erp/shared';
import { InvalidStatusTransitionError, NotFoundError, ValidationError } from '../../common/errors';
import { toOrderDto } from './order.mapper';
import type { OrderRepository } from './order.repository';

/**
 * The transition rule read backwards: every status an order may currently have for a move to
 * `to` to be legal. Derived from canTransitionStatus, so shared/ stays the single source of the
 * rule. Same-status moves (pending → pending) aren't in the map, so they are rejected too.
 */
function statusesAllowedToMoveTo(to: OrderStatus): OrderStatus[] {
  return ORDER_STATUSES.filter((from) => canTransitionStatus(from, to));
}

export class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  /**
   * One page of orders plus pagination metadata. Pages are an API concept; the repository
   * speaks limit/offset, so the conversion happens here. A page past the end returns an empty
   * `data` with the real `total` rather than an error, so the client can still render the pager.
   *
   * Every method returns OrderDto: the priority score is added here, on the way out, from the
   * caller's `now`. One `now` per request means every row in a page scores against the same day.
   */
  async list(query: ListOrdersQuery, now: Date): Promise<PaginatedResponse<OrderDto>> {
    const { page, limit, status, sort } = query;
    const { items, total } = await this.orders.findMany({
      status,
      sort,
      limit,
      offset: (page - 1) * limit,
    });
    return { data: items.map((order) => toOrderDto(order, now)), meta: { page, limit, total } };
  }

  /**
   * Creates an order from client input. The client only supplies product, quantity and due
   * date; the repository assigns id, `pending` status and timestamps from `now`.
   *
   * "Not in the past" lives here rather than in the shared schema because it depends on the
   * current date. Today counts as valid. Plain string comparison is safe because zero-padded
   * YYYY-MM-DD sorts in date order; "today" is the UTC date, as everywhere else in the app.
   */
  async create(input: CreateOrderInput, now: Date): Promise<OrderDto> {
    if (input.dueDate < toIsoDate(now)) {
      throw new ValidationError([{ path: 'dueDate', message: 'Due date cannot be in the past' }]);
    }

    // Copy the allowed fields by name instead of passing `input` through, so nothing else
    // can reach storage even if the schema stops rejecting unknown keys.
    const { productName, quantity, dueDate } = input;
    const created = await this.orders.create({ productName, quantity, dueDate }, now);
    return toOrderDto(created, now);
  }

  /**
   * Moves an order to a new status if the transition rules allow it.
   *
   * Write first, explain later: rather than read → check → write (where two requests could both
   * pass the check against the same old status), the rule goes into one conditional UPDATE as the
   * set of statuses the order must currently have. Only when that write matches nothing is the
   * order read, to decide between 404 and 409. The happy path is a single query.
   *
   * Edge case: another write could land between the failed UPDATE and the follow-up read, so the
   * `from` in the 409 message could be a moment out of date. The data itself is always correct.
   */
  async updateStatus(id: string, input: UpdateOrderStatusInput, now: Date): Promise<OrderDto> {
    const { status } = input;
    const updated = await this.orders.updateStatus(
      id,
      status,
      statusesAllowedToMoveTo(status),
      now,
    );
    if (updated) {
      return toOrderDto(updated, now);
    }

    const current = await this.orders.findById(id);
    if (!current) {
      throw new NotFoundError(`Order ${id} not found`);
    }
    throw new InvalidStatusTransitionError(current.status, status);
  }
}
