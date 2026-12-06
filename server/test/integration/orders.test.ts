// Integration test: real HTTP requests through the whole stack (Express middleware, Zod
// validation, controller, service, SQLite repository, error handler) on a fresh in-memory
// database per test. Checks status codes and response bodies, i.e. the API contract.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays, PAGE_LIMIT_DEFAULT, toIsoDate, type OrderDto } from '@smart-erp/shared';
import { createTestApp, type TestApp } from '../helpers/test-app';

// The controller reads the real clock, so the due date is relative to today rather than fixed.
const validOrder = () => ({
  productName: 'Steel bracket',
  quantity: 250,
  dueDate: addDays(toIsoDate(new Date()), 7),
});

describe('/api/orders', () => {
  let ctx: TestApp;

  beforeEach(() => {
    ctx = createTestApp();
  });

  afterEach(() => {
    ctx.db.close();
  });

  async function createOrder(): Promise<OrderDto> {
    const res = await request(ctx.app).post('/api/orders').send(validOrder()).expect(201);
    return res.body as OrderDto;
  }

  describe('POST', () => {
    it('creates a pending order with a priority score (201)', async () => {
      const input = validOrder();

      const res = await request(ctx.app).post('/api/orders').send(input);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ ...input, status: 'pending' });
      expect(Number.isInteger(res.body.priorityScore)).toBe(true);
      expect(res.body.priorityScore).toBeGreaterThanOrEqual(0);
      expect(res.body.priorityScore).toBeLessThanOrEqual(100);
    });

    it('rejects a negative quantity with a 400 on "quantity"', async () => {
      const res = await request(ctx.app)
        .post('/api/orders')
        .send({ ...validOrder(), quantity: -5 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'quantity' }));
    });

    it('rejects an unknown body key (400), so a client cannot set status on create', async () => {
      const res = await request(ctx.app)
        .post('/api/orders')
        .send({ ...validOrder(), status: 'completed' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      // Unknown keys are reported on the object itself, so the path is the root ('').
      expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: '' }));
    });
  });

  describe('GET', () => {
    it('returns the created order with pagination metadata', async () => {
      const created = await createOrder();

      const res = await request(ctx.app).get('/api/orders');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        data: [created],
        meta: { page: 1, limit: PAGE_LIMIT_DEFAULT, total: 1 },
      });
    });
  });

  describe('PATCH /:id', () => {
    it('applies an allowed transition (pending → in_progress) with 200', async () => {
      const created = await createOrder();

      const res = await request(ctx.app)
        .patch(`/api/orders/${created.id}`)
        .send({ status: 'in_progress' });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: created.id, status: 'in_progress' });
    });

    it('returns 404 for a well-formed id that does not exist', async () => {
      const res = await request(ctx.app)
        .patch(`/api/orders/${randomUUID()}`)
        .send({ status: 'in_progress' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 on "id" for a malformed id, before touching the database', async () => {
      const res = await request(ctx.app)
        .patch('/api/orders/not-a-uuid')
        .send({ status: 'in_progress' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'id' }));
    });

    it('returns 409 for an illegal transition (pending → completed) and keeps the status', async () => {
      const created = await createOrder();

      const res = await request(ctx.app)
        .patch(`/api/orders/${created.id}`)
        .send({ status: 'completed' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
      const list = await request(ctx.app).get('/api/orders');
      expect(list.body.data[0].status).toBe('pending');
    });
  });
});
