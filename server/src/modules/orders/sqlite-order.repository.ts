// SQLite implementation of OrderRepository. The only file that knows the orders table's column
// names; everything above it works with the camelCase Order type.
import { randomUUID } from 'node:crypto';
import type { OrderSortField, OrderStatus } from '@smart-erp/shared';
import type { Db } from '../../db/connection';
import type { Order } from './order';
import type { NewOrder, OrderListOptions, OrderPage, OrderRepository } from './order.repository';

/** One row of the orders table as better-sqlite3 returns it. */
interface OrderRow {
  id: string;
  product_name: string;
  quantity: number;
  // Typed as OrderStatus rather than string: the table's CHECK constraint guarantees it.
  status: OrderStatus;
  due_date: string;
  created_at: string;
  updated_at: string;
}

/** Named parameters for the WHERE clause; keys match the `@name` placeholders. */
interface WhereParams {
  status?: OrderStatus;
}

interface WhereClause {
  /** Either '' or a complete `WHERE ...` fragment, built only from constant strings. */
  sql: string;
  params: WhereParams;
}

const ORDER_COLUMNS = 'id, product_name, quantity, status, due_date, created_at, updated_at';

/**
 * Whitelist from API sort key to ORDER BY clause. Only these constants are ever interpolated
 * into SQL, never request input. Keyed by the OrderSortField union, so adding a sort field in
 * shared/ won't compile until it is mapped here. `id` breaks ties so pages are stable, and
 * matches the trailing column of the indexes in 001_init.sql.
 */
const ORDER_BY: Readonly<Record<OrderSortField, string>> = {
  dueDate: 'due_date ASC, id ASC',
  createdAt: 'created_at DESC, id DESC',
};

/** The single place where snake_case columns become the camelCase domain type. */
function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Each optional filter contributes a fragment and its bound value. The count and page queries
 * both use the result, so `total` always counts exactly the rows being paged through.
 */
function buildWhere(options: OrderListOptions): WhereClause {
  const conditions: string[] = [];
  const params: WhereParams = {};

  if (options.status !== undefined) {
    conditions.push('status = @status');
    params.status = options.status;
  }

  return {
    sql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export class SqliteOrderRepository implements OrderRepository {
  constructor(private readonly db: Db) {}

  async findMany(options: OrderListOptions): Promise<OrderPage> {
    const where = buildWhere(options);

    const countStatement = this.db.prepare<WhereParams, { total: number }>(
      `SELECT COUNT(*) AS total FROM orders ${where.sql}`,
    );
    const pageStatement = this.db.prepare<
      WhereParams & { limit: number; offset: number },
      OrderRow
    >(
      `SELECT ${ORDER_COLUMNS} FROM orders ${where.sql}
       ORDER BY ${ORDER_BY[options.sort]}
       LIMIT @limit OFFSET @offset`,
    );

    // One read transaction, so the count and the page come from the same snapshot even if
    // another connection (e.g. the seed script) writes in between.
    return this.db.transaction((): OrderPage => {
      // COUNT(*) always returns exactly one row; `?? 0` only satisfies get()'s `| undefined`.
      const total = countStatement.get(where.params)?.total ?? 0;
      const rows = pageStatement.all({
        ...where.params,
        limit: options.limit,
        offset: options.offset,
      });
      return { items: rows.map(toOrder), total };
    })();
  }

  async create(data: NewOrder, now: Date): Promise<Order> {
    const timestamp = now.toISOString();
    // Named parameters keep every value out of the SQL text. Status is bound explicitly rather
    // than left to the column DEFAULT, so "new orders start as pending" is visible here.
    // RETURNING hands back the row exactly as stored, in the same atomic statement, so no
    // second query (or findById) is needed and nothing can change the row in between.
    const insertStatement = this.db.prepare<Order, OrderRow>(
      `INSERT INTO orders (${ORDER_COLUMNS})
       VALUES (@id, @productName, @quantity, @status, @dueDate, @createdAt, @updatedAt)
       RETURNING ${ORDER_COLUMNS}`,
    );

    const row = insertStatement.get({
      id: randomUUID(),
      productName: data.productName,
      quantity: data.quantity,
      status: 'pending',
      dueDate: data.dueDate,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    // A successful INSERT ... RETURNING always yields one row; reaching this is a driver bug.
    if (row === undefined) {
      throw new Error('INSERT ... RETURNING returned no row');
    }
    return toOrder(row);
  }

  async findById(id: string): Promise<Order | null> {
    const selectStatement = this.db.prepare<{ id: string }, OrderRow>(
      `SELECT ${ORDER_COLUMNS} FROM orders WHERE id = @id`,
    );
    const row = selectStatement.get({ id });
    return row === undefined ? null : toOrder(row);
  }

  async updateStatus(
    id: string,
    status: OrderStatus,
    expectedStatuses: readonly OrderStatus[],
    now: Date,
  ): Promise<Order | null> {
    // The status precondition sits in the WHERE clause, so SQLite checks it against the row as
    // it is at write time: one atomic statement, with no gap between check and write for another
    // request to slip into. json_each() unpacks the list from a single bound JSON parameter, so
    // the SQL text is constant whatever the list's length and no value is ever interpolated.
    const updateStatement = this.db.prepare<
      { id: string; status: OrderStatus; expectedStatuses: string; updatedAt: string },
      OrderRow
    >(
      `UPDATE orders
       SET status = @status, updated_at = @updatedAt
       WHERE id = @id AND status IN (SELECT value FROM json_each(@expectedStatuses))
       RETURNING ${ORDER_COLUMNS}`,
    );

    const row = updateStatement.get({
      id,
      status,
      expectedStatuses: JSON.stringify(expectedStatuses),
      updatedAt: now.toISOString(),
    });
    // No row: the id doesn't exist or the status precondition failed. The caller decides which.
    return row === undefined ? null : toOrder(row);
  }
}
