import type { CreateOrderInput, OrderSortField, OrderStatus } from '@smart-erp/shared';
import type { Order } from './order';

/**
 * Storage-level list options. Uses limit/offset rather than page numbers; the service
 * converts `page` to `offset`, so paging style stays an API concern.
 */
export interface OrderListOptions {
  status?: OrderStatus;
  /** dueDate sorts ascending, createdAt descending. Ties break on id for stable pages. */
  sort: OrderSortField;
  limit: number;
  offset: number;
}

export interface OrderPage {
  items: Order[];
  /** Count of all orders matching the filter, ignoring limit/offset. */
  total: number;
}

/** Fields the caller supplies; id, status and timestamps are set by the repository. */
export type NewOrder = CreateOrderInput;

/**
 * The only way the rest of the server touches order storage.
 *
 * Methods are async even though better-sqlite3 is synchronous, so a Postgres or remote
 * implementation can replace the SQLite one without changing any caller.
 * `now` is passed in rather than read from the clock, so timestamps are deterministic in tests.
 * Business rules (status transitions, due date not in the past) belong to the service, not here.
 */
export interface OrderRepository {
  findMany(options: OrderListOptions): Promise<OrderPage>;

  /** Resolves to null when no order has this id. */
  findById(id: string): Promise<Order | null>;

  /** Generates a UUID, sets status to `pending` and both timestamps to `now`. */
  create(data: NewOrder, now: Date): Promise<Order>;

  /**
   * Conditional write (compare-and-set): sets `status`, and `updated_at` to `now`, only if the
   * order's current status is one of `expectedStatuses`. The check and the write are one atomic
   * step, so two concurrent requests can't both pass a check made against the same old status.
   *
   * Resolves to null when no order has this id OR its status isn't in `expectedStatuses`; the
   * caller tells the two apart. Which statuses to expect is a business rule the caller decides.
   */
  updateStatus(
    id: string,
    status: OrderStatus,
    expectedStatuses: readonly OrderStatus[],
    now: Date,
  ): Promise<Order | null>;
}
