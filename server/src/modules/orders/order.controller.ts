// HTTP layer for orders: turns validated request data into service calls and service results
// into responses. No business rules and no SQL; errors are thrown and Express 5 forwards
// rejected promises to errorHandler, so handlers need no try/catch.
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamsSchema,
  updateOrderStatusSchema,
} from '@smart-erp/shared';
import type { RequestSchemas, ValidatedHandler } from '../../middleware/validate';
import type { OrderService } from './order.service';

/**
 * Declared here because the handler's types derive from them; the router passes the same
 * consts to validate(), so the runtime check and the compile-time type can't drift apart.
 */
export const listOrdersSchemas = { query: listOrdersQuerySchema } satisfies RequestSchemas;
export const createOrderSchemas = { body: createOrderSchema } satisfies RequestSchemas;
export const updateOrderStatusSchemas = {
  params: orderIdParamsSchema,
  body: updateOrderStatusSchema,
} satisfies RequestSchemas;

export interface OrderController {
  list: ValidatedHandler<typeof listOrdersSchemas>;
  create: ValidatedHandler<typeof createOrderSchemas>;
  updateStatus: ValidatedHandler<typeof updateOrderStatusSchemas>;
}

export function createOrderController(service: OrderService): OrderController {
  // `now` is read here, at the HTTP edge, and nowhere else: it drives timestamps and the priority
  // score, and passing it in keeps the service deterministic in tests.
  return {
    list: async (_req, res) => {
      const { query } = res.locals.validated;
      res.json(await service.list(query, new Date()));
    },

    create: async (_req, res) => {
      const { body } = res.locals.validated;
      res.status(201).json(await service.create(body, new Date()));
    },

    // 200 is Express's default. 404/409 arrive as thrown domain errors, mapped by errorHandler.
    updateStatus: async (_req, res) => {
      const { params, body } = res.locals.validated;
      res.json(await service.updateStatus(params.id, body, new Date()));
    },
  };
}
