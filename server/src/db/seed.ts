import { randomUUID } from 'node:crypto';
import { addDays, toIsoDate, type OrderStatus } from '@smart-erp/shared';
import type { Order } from '../modules/orders/order';
import type { Db } from './connection';

const MS_PER_DAY = 86_400_000;

/** Days are offsets from `now`, so the demo data never goes stale. */
interface SeedOrderSpec {
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Negative = overdue. */
  dueInDays: number;
  createdDaysAgo: number;
  /** Last status change; equals createdDaysAgo for orders never touched. */
  updatedDaysAgo: number;
}

// A spread of statuses, quantities and due dates: overdue work, orders due today and this
// week, and some weeks out, so filtering, sorting and the priority score all have something
// to show. Kept one order per line so the set reads as a table.
// prettier-ignore
const SEED_ORDERS: readonly SeedOrderSpec[] = [
  { productName: 'Steel Bracket A-12', quantity: 500, status: 'completed', dueInDays: -5, createdDaysAgo: 20, updatedDaysAgo: 6 },
  { productName: 'Rubber Gasket Set', quantity: 1200, status: 'completed', dueInDays: -2, createdDaysAgo: 14, updatedDaysAgo: 3 },
  { productName: 'Hydraulic Valve HV-200', quantity: 40, status: 'in_progress', dueInDays: -1, createdDaysAgo: 10, updatedDaysAgo: 4 },
  { productName: 'Gearbox Assembly GX-5', quantity: 25, status: 'in_progress', dueInDays: 0, createdDaysAgo: 9, updatedDaysAgo: 2 },
  { productName: 'Stainless Bolt M8x40', quantity: 10000, status: 'pending', dueInDays: 1, createdDaysAgo: 3, updatedDaysAgo: 3 },
  { productName: 'PCB Controller Board v3', quantity: 300, status: 'in_progress', dueInDays: 2, createdDaysAgo: 7, updatedDaysAgo: 1 },
  { productName: 'Copper Wire Spool 2.5mm', quantity: 80, status: 'completed', dueInDays: 3, createdDaysAgo: 8, updatedDaysAgo: 1 },
  { productName: 'Aluminium Housing 40mm', quantity: 750, status: 'pending', dueInDays: 5, createdDaysAgo: 2, updatedDaysAgo: 2 },
  { productName: 'Conveyor Belt Segment', quantity: 60, status: 'pending', dueInDays: 14, createdDaysAgo: 1, updatedDaysAgo: 1 },
  { productName: 'Injection Mould Insert', quantity: 12, status: 'pending', dueInDays: 30, createdDaysAgo: 0, updatedDaysAgo: 0 },
];

function daysBefore(now: Date, days: number): string {
  return new Date(now.getTime() - days * MS_PER_DAY).toISOString();
}

/** Demo orders relative to `now`. Everything except the random ids is deterministic. */
export function buildSeedOrders(now: Date): Order[] {
  const today = toIsoDate(now);
  return SEED_ORDERS.map((spec) => ({
    id: randomUUID(),
    productName: spec.productName,
    quantity: spec.quantity,
    status: spec.status,
    dueDate: addDays(today, spec.dueInDays),
    createdAt: daysBefore(now, spec.createdDaysAgo),
    updatedAt: daysBefore(now, spec.updatedDaysAgo),
  }));
}

/**
 * Replaces every order with the demo set in one transaction and returns how many were inserted.
 * Writes SQL directly because there is no SQLite repository yet; it can switch to
 * `OrderRepository.create` once one exists.
 */
export function seedOrders(db: Db, now: Date): number {
  const orders = buildSeedOrders(now);
  const insert = db.prepare<Order>(`
    INSERT INTO orders (id, product_name, quantity, status, due_date, created_at, updated_at)
    VALUES (@id, @productName, @quantity, @status, @dueDate, @createdAt, @updatedAt)
  `);

  db.transaction(() => {
    db.exec('DELETE FROM orders');
    for (const order of orders) {
      insert.run(order);
    }
  })();
  return orders.length;
}
