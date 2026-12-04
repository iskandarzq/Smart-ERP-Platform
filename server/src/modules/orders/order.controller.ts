// HTTP layer for orders: turns validated request data into service calls and service results
// into responses. No business rules and no SQL; errors are thrown and Express 5 forwards
// rejected promises to errorHandler, so handlers need no try/catch.
import { listOrdersQuerySchema } from '@smart-erp/shared';
import type { RequestSchemas, ValidatedHandler } from '../../middleware/validate';
import type { OrderService } from './order.service';

/**
 * Declared here because the handler's types derive from it; the router passes the same const
 * to validate(), so the runtime check and the compile-time type can't drift apart.
 */
export const listOrdersSchemas = { query: listOrdersQuerySchema } satisfies RequestSchemas;

export interface OrderController {
  list: ValidatedHandler<typeof listOrdersSchemas>;
}

export function createOrderController(service: OrderService): OrderController {
  return {
    list: async (_req, res) => {
      const { query } = res.locals.validated;
      res.json(await service.list(query));
    },
  };
}
