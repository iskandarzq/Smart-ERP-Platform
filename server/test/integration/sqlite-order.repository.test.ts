// Integration test: SqliteOrderRepository.updateStatus against a real (in-memory) SQLite database.
//
// What this proves: a status change based on an out-of-date read is rejected by the write itself.
// The second updateStatus call stands in for request B, which read the order as `pending` before
// request A moved it to `in_progress`. B's stale read is passed in as `expectedStatuses`, so the
// interleaving "B reads, A writes, B writes" happens on every run, not just when scheduling allows.
//
// Why read-then-write would fail it: if the status were checked against a value read earlier and
// the write were unconditional (`UPDATE orders SET ... WHERE id = ?`), B's write would go through.
// The second call would return an order instead of null, and updated_at would become STALE_WRITE.
// The conditional `UPDATE ... WHERE id = @id AND status IN (...)` checks the row as it is at write
// time, so B's write matches no row.
//
// Unlike orders.concurrency.test.ts, nothing here depends on timing. That test can't force the two
// requests to interleave, because better-sqlite3 is synchronous and each request finishes before
// the other runs.
//
// Limit: a version that re-read the row inside updateStatus right before an unconditional write
// would still pass here, because nothing in one process can run between two synchronous
// statements. This test pins the contract that the write enforces the precondition.
import { createTestDb } from '../helpers/test-app';
import type { Db } from '../../src/db/connection';
import { SqliteOrderRepository } from '../../src/modules/orders/sqlite-order.repository';

const CREATED_AT = new Date('2026-03-01T09:00:00.000Z');
const FIRST_WRITE = new Date('2026-03-01T10:00:00.000Z');
const STALE_WRITE = new Date('2026-03-01T11:00:00.000Z');

describe('SqliteOrderRepository.updateStatus', () => {
  let db: Db;
  let repo: SqliteOrderRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteOrderRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('rejects a second write based on the same stale status and leaves the row untouched', async () => {
    const order = await repo.create(
      { productName: 'Steel Bolt', quantity: 50, dueDate: '2026-03-10' },
      CREATED_AT,
    );
    expect(order.status).toBe('pending');

    // Request A: read pending, writes in_progress.
    const first = await repo.updateStatus(order.id, 'in_progress', ['pending'], FIRST_WRITE);
    expect(first).toMatchObject({
      id: order.id,
      status: 'in_progress',
      updatedAt: FIRST_WRITE.toISOString(),
    });

    // Request B: also read pending (before A's write), so it expects pending too.
    const second = await repo.updateStatus(order.id, 'in_progress', ['pending'], STALE_WRITE);
    expect(second).toBeNull();

    const stored = await repo.findById(order.id);
    expect(stored).toMatchObject({
      status: 'in_progress',
      updatedAt: FIRST_WRITE.toISOString(),
    });
  });
});
