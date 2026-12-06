// Builds the real app (real router, service, SQLite repository) on a throwaway in-memory
// database, through the same composition root the server uses. Nothing touches server/data.
import type { Express } from 'express';
import { loadEnv } from '../../src/config/env';
import { buildContainer } from '../../src/container';
import { IN_MEMORY_DB_PATH, openDatabase, type Db } from '../../src/db/connection';
import { runMigrations } from '../../src/db/migrate';

export interface TestApp {
  app: Express;
  /** Close it in afterEach; the database disappears with the handle. */
  db: Db;
}

export function createTestApp(): TestApp {
  const db = openDatabase(IN_MEMORY_DB_PATH);
  runMigrations(db);
  // A plain object instead of process.env, so a developer's .env can never leak into tests.
  const env = loadEnv({ NODE_ENV: 'test', DB_PATH: IN_MEMORY_DB_PATH });
  const { app } = buildContainer({ env, db });
  return { app, db };
}
