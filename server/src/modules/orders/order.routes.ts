import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { createOrderSchemas, listOrdersSchemas, type OrderController } from './order.controller';

/** Maps paths and methods to validation + controller handlers. Mounted at /api/orders. */
export function createOrderRouter(controller: OrderController): Router {
  const router = Router();

  router.get('/', validate(listOrdersSchemas), controller.list);
  router.post('/', validate(createOrderSchemas), controller.create);

  return router;
}
