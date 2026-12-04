// Composition root: the one place that creates concrete objects and connects them
// (repository → service → controller → router → app). Everything else receives its
// dependencies as parameters and depends on interfaces, so swapping SQLite for another store,
// or a real repository for a fake in tests, only changes the wiring here.
//
// The database is opened (and migrated) by server.ts, not here: its lifetime belongs to the
// process, which must close it on shutdown, and tests pass in their own `:memory:` database.
import type { Express } from 'express';
import { createApp } from './app';
import type { Env } from './config/env';
import { pingDatabase, type Db } from './db/connection';
import { createOrderController } from './modules/orders/order.controller';
import { createOrderRouter } from './modules/orders/order.routes';
import { OrderService } from './modules/orders/order.service';
import { SqliteOrderRepository } from './modules/orders/sqlite-order.repository';

export interface ContainerDeps {
  env: Env;
  db: Db;
}

export interface Container {
  app: Express;
}

export function buildContainer({ env, db }: ContainerDeps): Container {
  const orderRepository = new SqliteOrderRepository(db);
  const orderService = new OrderService(orderRepository);
  const orderController = createOrderController(orderService);
  const orderRouter = createOrderRouter(orderController);

  const app = createApp({
    corsOrigins: env.corsOrigins,
    checkDatabase: () => pingDatabase(db),
    orderRouter,
  });

  return { app };
}
