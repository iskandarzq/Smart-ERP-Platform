// Builds the Express app without listening. server.ts owns the port and process lifecycle,
// so tests can hand this app straight to Supertest with an in-memory database.
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/error-handler';
import { notFound } from './middleware/not-found';
import { createHealthRouter } from './modules/health/health.routes';

/** Express's default, set explicitly. Orders are tiny; anything larger is a mistake or abuse. */
const JSON_BODY_LIMIT = '100kb';

/**
 * Only what the app needs, not Env or the database handle, so it stays decoupled from config
 * loading and SQLite, and tests can pass plain fakes.
 */
export interface AppDeps {
  corsOrigins: readonly string[];
  /** Throws when the database is unusable. */
  checkDatabase: () => void;
  // ORDERS MODULE: add `orderRouter: Router;` here (import type { Router } from 'express').
}

export function createApp(deps: AppDeps): Express {
  const app = express();

  // Order matters: security headers and CORS run first so they apply to every response,
  // including errors; the body parser runs before any route that reads req.body.
  app.use(helmet());
  // No `credentials`: the token travels in the Authorization header, not a cookie.
  app.use(cors({ origin: [...deps.corsOrigins] }));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  // Public: probes must work without a token, so this stays ahead of any auth middleware.
  app.use('/api/health', createHealthRouter({ checkDatabase: deps.checkDatabase }));

  // ───────────────── ORDERS MODULE: mount your router here ─────────────────
  // 1. Add `orderRouter: Router` to AppDeps above.
  // 2. app.use('/api/orders', deps.orderRouter);
  //    (the auth step will later insert `authenticate` before deps.orderRouter)
  // ──────────────────────────────────────────────────────────────────────────

  // Must stay last: notFound catches unmatched routes, errorHandler formats every error.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
