import path from 'node:path';
import { z } from 'zod';
import { IN_MEMORY_DB_PATH } from '../db/connection';

/** The server/ package root, so a relative DB_PATH never depends on the current directory. */
const SERVER_ROOT = path.resolve(__dirname, '..', '..');

/** The Vite dev server, which is the only browser client during local development. */
const DEFAULT_CORS_ORIGIN = 'http://localhost:5173';

/**
 * True for a bare origin such as `http://localhost:5173`. The browser sends the Origin header
 * in exactly that form, so a path or trailing slash here would never match and CORS would
 * silently fail; rejecting it at startup surfaces the mistake immediately.
 */
function isExactOrigin(value: string): boolean {
  return URL.canParse(value) && new URL(value).origin === value;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DB_PATH: z.string().trim().min(1).default('data/smart-erp.db'),
  // Comma-separated so a deployed frontend and local dev can both be allowed.
  CORS_ORIGIN: z
    .string()
    .default(DEFAULT_CORS_ORIGIN)
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    )
    .pipe(
      z
        .array(
          z.string().refine(isExactOrigin, {
            error: (issue) =>
              `"${String(issue.input)}" must be an origin like ${DEFAULT_CORS_ORIGIN} (scheme://host:port, no path or trailing slash)`,
          }),
        )
        .min(1, 'At least one origin is required'),
    ),
});

export type NodeEnv = z.infer<typeof envSchema>['NODE_ENV'];

export interface Env {
  nodeEnv: NodeEnv;
  port: number;
  /** Absolute path, or `:memory:`. */
  dbPath: string;
  /** Browser origins allowed to call the API. */
  corsOrigins: string[];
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

  const { NODE_ENV, PORT, DB_PATH, CORS_ORIGIN } = result.data;
  return {
    nodeEnv: NODE_ENV,
    port: PORT,
    dbPath: DB_PATH === IN_MEMORY_DB_PATH ? DB_PATH : path.resolve(SERVER_ROOT, DB_PATH),
    corsOrigins: CORS_ORIGIN,
  };
}
