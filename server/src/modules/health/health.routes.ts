import { Router } from 'express';

export interface HealthDeps {
  /** Throws when the database is unusable. Injected so this module never imports SQLite. */
  checkDatabase: () => void;
}

/**
 * Probe response for hosting platforms and uptime monitors. Its shape is deliberately not
 * ApiErrorBody: probes read the status code, and there's no user-facing error to describe.
 */
type HealthResponse = { status: 'ok' } | { status: 'unavailable' };

export function createHealthRouter({ checkDatabase }: HealthDeps): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    try {
      checkDatabase();
    } catch (err) {
      console.error('Health check failed:', err);
      res.status(503).json({ status: 'unavailable' } satisfies HealthResponse);
      return;
    }
    res.json({ status: 'ok' } satisfies HealthResponse);
  });

  return router;
}
