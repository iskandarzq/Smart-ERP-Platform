// Unit test: OrderService runs against an in-memory fake repository instead of SQLite, so these
// tests check only the business rules (due date, 404 vs 409, transitions), not SQL or HTTP.
import { randomUUID } from 'node:crypto';
import type { OrderStatus } from '@smart-erp/shared';
import {
  InvalidStatusTransitionError,
  NotFoundError,
  ValidationError,
} from '../../src/common/errors';
import type { Order } from '../../src/modules/orders/order';
import type {
  NewOrder,
  OrderListOptions,
  OrderPage,
  OrderRepository,
} from '../../src/modules/orders/order.repository';
import { OrderService } from '../../src/modules/orders/order.service';

/**
 * A working, Map-backed OrderRepository. `implements` makes the compiler keep it in sync with the
 * real interface. updateStatus keeps the compare-and-set contract: it writes only when the current
 * status is one of `expectedStatuses`, and otherwise returns null.
 */
class FakeOrderRepository implements OrderRepository {
  readonly orders = new Map<string, Order>();

  async findMany(options: OrderListOptions): Promise<OrderPage> {
    const all = [...this.orders.values()].filter(
      (order) => options.status === undefined || order.status === options.status,
    );
    return { items: all.slice(options.offset, options.offset + options.limit), total: all.length };
  }

  async findById(id: string): Promise<Order | null> {
    return this.orders.get(id) ?? null;
  }

  async create(data: NewOrder, now: Date): Promise<Order> {
    const timestamp = now.toISOString();
    const order: Order = {
      id: randomUUID(),
      ...data,
      status: 'pending',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.orders.set(order.id, order);
    return order;
  }

  async updateStatus(
    id: string,
    status: OrderStatus,
    expectedStatuses: readonly OrderStatus[],
    now: Date,
  ): Promise<Order | null> {
    const current = this.orders.get(id);
    if (!current || !expectedStatuses.includes(current.status)) {
      return null;
    }
    const updated: Order = { ...current, status, updatedAt: now.toISOString() };
    this.orders.set(id, updated);
    return updated;
  }
}

const NOW = new Date('2026-06-15T12:00:00Z');

describe('OrderService', () => {
  let repository: FakeOrderRepository;
  let service: OrderService;

  beforeEach(() => {
    repository = new FakeOrderRepository();
    service = new OrderService(repository);
  });

  describe('create', () => {
    it('rejects a due date in the past with a ValidationError on "dueDate" and stores nothing', async () => {
      const result = service.create(
        { productName: 'Widget', quantity: 10, dueDate: '2026-06-14' },
        NOW,
      );

      await expect(result).rejects.toBeInstanceOf(ValidationError);
      await expect(result).rejects.toMatchObject({
        details: [expect.objectContaining({ path: 'dueDate' })],
      });
      expect(repository.orders.size).toBe(0);
    });
  });

  describe('updateStatus', () => {
    it('throws NotFoundError for an unknown id', async () => {
      await expect(
        service.updateStatus(randomUUID(), { status: 'in_progress' }, NOW),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it('throws InvalidStatusTransitionError for an illegal move and leaves the order unchanged', async () => {
      const order = await repository.create(
        { productName: 'Widget', quantity: 10, dueDate: '2026-06-20' },
        NOW,
      );

      const result = service.updateStatus(order.id, { status: 'completed' }, NOW);

      await expect(result).rejects.toBeInstanceOf(InvalidStatusTransitionError);
      await expect(result).rejects.toMatchObject({ from: 'pending', to: 'completed' });
      expect(repository.orders.get(order.id)?.status).toBe('pending');
    });
  });
});
