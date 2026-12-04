// SQLite implementation of OrderRepository. The only file that knows the orders table's column
// names; everything above it works with the camelCase Order type.
import type { OrderSortField, OrderStatus } from '@smart-erp/shared';
import type { Db } from '../../db/connection';
import type { Order } from './order';
import type { OrderListOptions, OrderPage, OrderRepository } from './order.repository';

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

  // Not needed until POST/PATCH. Plain Errors, so an accidental call surfaces as a 500.
  async findById(): Promise<Order | null> {
    throw new Error('Not implemented: findById arrives with PATCH /api/orders/:id');
  }

  async create(): Promise<Order> {
    throw new Error('Not implemented: create arrives with POST /api/orders');
  }

  async updateStatus(): Promise<Order | null> {
    throw new Error('Not implemented: updateStatus arrives with PATCH /api/orders/:id');
  }
}
