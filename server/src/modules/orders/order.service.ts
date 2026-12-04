// Business layer for orders. Knows nothing about HTTP (no req/res) or SQL: it receives an
// OrderRepository interface, so unit tests can pass a fake and the storage can change freely.
import {
  toIsoDate,
  type CreateOrderInput,
  type ListOrdersQuery,
  type PaginatedResponse,
} from '@smart-erp/shared';
import { ValidationError } from '../../common/errors';
import type { Order } from './order';
import type { OrderRepository } from './order.repository';

export class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  /**
   * One page of orders plus pagination metadata. Pages are an API concept; the repository
   * speaks limit/offset, so the conversion happens here. A page past the end returns an empty
   * `data` with the real `total` rather than an error, so the client can still render the pager.
   */
  async list(query: ListOrdersQuery): Promise<PaginatedResponse<Order>> {
    const { page, limit, status, sort } = query;
    const { items, total } = await this.orders.findMany({
      status,
      sort,
      limit,
      offset: (page - 1) * limit,
    });
    return { data: items, meta: { page, limit, total } };
  }

  /**
   * Creates an order from client input. The client only supplies product, quantity and due
   * date; the repository assigns id, `pending` status and timestamps from `now`.
   *
   * "Not in the past" lives here rather than in the shared schema because it depends on the
   * current date. Today counts as valid. Plain string comparison is safe because zero-padded
   * YYYY-MM-DD sorts in date order; "today" is the UTC date, as everywhere else in the app.
   */
  async create(input: CreateOrderInput, now: Date): Promise<Order> {
    if (input.dueDate < toIsoDate(now)) {
      throw new ValidationError([{ path: 'dueDate', message: 'Due date cannot be in the past' }]);
    }

    // Copy the allowed fields by name instead of passing `input` through, so nothing else
    // can reach storage even if the schema stops rejecting unknown keys.
    const { productName, quantity, dueDate } = input;
    return this.orders.create({ productName, quantity, dueDate }, now);
  }
}
