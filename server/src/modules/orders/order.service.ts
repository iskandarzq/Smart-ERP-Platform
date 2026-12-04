// Business layer for orders. Knows nothing about HTTP (no req/res) or SQL: it receives an
// OrderRepository interface, so unit tests can pass a fake and the storage can change freely.
import type { ListOrdersQuery, PaginatedResponse } from '@smart-erp/shared';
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
}
