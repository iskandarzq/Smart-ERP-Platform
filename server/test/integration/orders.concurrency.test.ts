// Integration test: two simultaneous requests race to make the same status change.
//
// What this proves: the observable contract under a race. Exactly one request wins (200), the
// other gets 409 INVALID_STATUS_TRANSITION (not a second 200, and not a 404 or 500), and the
// stored status is the winner's. That runs the service's "conditional write first, then read to
// tell 404 from 409" path end to end.
//
// What it does NOT prove: atomicity. better-sqlite3 is synchronous and the repository's async
// methods resolve immediately, so once one request reaches the controller, its whole read → check
// → write chain finishes in microtasks before the other request's I/O callback can run. A naive
// read-then-write service would very likely pass this test too. The real guarantee is the single
// conditional `UPDATE ... WHERE status IN (...)` in SqliteOrderRepository, which also holds across
// processes sharing one database file; forcing an interleaving needs a test that makes the
// repository yield between calls.
import request from 'supertest';
import { addDays, toIsoDate, type OrderDto } from '@smart-erp/shared';
import { createTestApp, type TestApp } from '../helpers/test-app';

describe('concurrent PATCH /api/orders/:id', () => {
  let ctx: TestApp;

  beforeEach(() => {
    ctx = createTestApp();
  });

  afterEach(() => {
    ctx.db.close();
  });

  it('lets exactly one of two simultaneous pending → in_progress requests win', async () => {
    const created = await request(ctx.app)
      .post('/api/orders')
      .send({ productName: 'Gear', quantity: 40, dueDate: addDays(toIsoDate(new Date()), 3) })
      .expect(201);
    const { id } = created.body as OrderDto;

    const move = () => request(ctx.app).patch(`/api/orders/${id}`).send({ status: 'in_progress' });
    const responses = await Promise.all([move(), move()]);

    expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);
    const loser = responses.find((res) => res.status === 409);
    expect(loser?.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const list = await request(ctx.app).get('/api/orders');
    expect(list.body.data[0].status).toBe('in_progress');
  });
});
