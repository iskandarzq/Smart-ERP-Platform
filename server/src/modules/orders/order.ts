import type { OrderDto } from '@smart-erp/shared';

/**
 * A stored order: the API shape without `priorityScore`, which depends on today's date
 * and is therefore computed on read, never stored.
 */
export type Order = Omit<OrderDto, 'priorityScore'>;
