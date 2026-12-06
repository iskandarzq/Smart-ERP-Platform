// Unit test: calculatePriority is a pure function, so it runs with no app, no database and no
// mocks. A fixed `now` makes every expectation deterministic, whatever day the suite runs.
import type { OrderStatus } from '@smart-erp/shared';
import { QUANTITY_MAX } from '@smart-erp/shared';
import { calculatePriority } from '../../src/modules/orders/priority-score';

const NOW = new Date('2026-06-15T12:00:00Z');
const TODAY = '2026-06-15';

function score(quantity: number, dueDate: string, status: OrderStatus = 'pending'): number {
  return calculatePriority({ quantity, dueDate, status }, NOW);
}

describe('calculatePriority', () => {
  it('scores completed orders 0, even when due today with the largest quantity', () => {
    expect(score(QUANTITY_MAX, TODAY, 'completed')).toBe(0);
  });

  it('scores an overdue order the same as one due today (urgency is capped)', () => {
    expect(score(500, '2026-06-10')).toBe(score(500, TODAY));
  });

  it.each([
    { quantity: 1, dueDate: '2026-12-31' }, // smallest, far future
    { quantity: 1, dueDate: TODAY },
    { quantity: 1, dueDate: '2025-01-01' }, // long overdue
    { quantity: QUANTITY_MAX, dueDate: '2026-12-31' },
    { quantity: QUANTITY_MAX, dueDate: TODAY },
    { quantity: QUANTITY_MAX, dueDate: '2025-01-01' }, // largest, long overdue
    { quantity: 250, dueDate: '2026-06-30' },
  ])('stays an integer within 0–100 (qty $quantity, due $dueDate)', ({ quantity, dueDate }) => {
    const result = score(quantity, dueDate);

    expect(Number.isInteger(result)).toBe(true);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThanOrEqual(100);
  });

  it('reaches exactly 0 and 100 at the extremes', () => {
    expect(score(1, '2026-12-31')).toBe(0);
    expect(score(QUANTITY_MAX, '2025-01-01')).toBe(100);
  });

  it('scores a larger quantity higher when the due date is the same', () => {
    expect(score(10_000, '2026-06-25')).toBeGreaterThan(score(10, '2026-06-25'));
  });
});
