import { Router } from 'express';
import { validate } from '../../middleware/validate';
import {
  createOrderSchemas,
  listOrdersSchemas,
  updateOrderStatusSchemas,
  type OrderController,
} from './order.controller';

/** Maps paths and methods to validation + controller handlers. Mounted at /api/orders. */
export function createOrderRouter(controller: OrderController): Router {
  const router = Router();

  router.get('/', validate(listOrdersSchemas), controller.list);
  router.post('/', validate(createOrderSchemas), controller.create);
  // One validate() for params and body, so a bad id and a bad body come back in one 400.
  router.patch('/:id', validate(updateOrderStatusSchemas), controller.updateStatus);

  return router;
}
