import path from 'node:path';
import { z } from 'zod';
import { IN_MEMORY_DB_PATH } from '../db/connection';

/** The server/ package root, so a relative DB_PATH never depends on the current directory. */
const SERVER_ROOT = path.resolve(__dirname, '..', '..');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DB_PATH: z.string().trim().min(1).default('data/smart-erp.db'),
});

export type NodeEnv = z.infer<typeof envSchema>['NODE_ENV'];

export interface Env {
  nodeEnv: NodeEnv;
  port: number;
  /** Absolute path, or `:memory:`. */
  dbPath: string;
}

/**
 * Validates the environment once at startup and fails fast with every problem listed.
 * Takes the source as an argument so tests can pass a plain object instead of process.env.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }

  const { NODE_ENV, PORT, DB_PATH } = result.data;
  return {
    nodeEnv: NODE_ENV,
    port: PORT,
    dbPath: DB_PATH === IN_MEMORY_DB_PATH ? DB_PATH : path.resolve(SERVER_ROOT, DB_PATH),
  };
}
