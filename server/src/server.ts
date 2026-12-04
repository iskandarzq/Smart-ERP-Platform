// Entry point: npm run dev -w server
// Owns the process lifecycle (config, database, port, signals). The app itself is built
// in app.ts and wired in container.ts.
import type { Server } from 'node:http';
import { loadEnv } from './config/env';
import { buildContainer } from './container';
import { openDatabase, type Db } from './db/connection';
import { runMigrations } from './db/migrate';

/** How long in-flight requests get to finish before connections are cut. */
const SHUTDOWN_TIMEOUT_MS = 10_000;

function closeDatabase(db: Db): void {
  if (db.open) {
    db.close();
  }
}

/**
 * First SIGINT/SIGTERM: stop accepting connections, let in-flight requests finish, then close
 * the database (which also checkpoints the WAL file). A second signal, or the timeout, cuts
 * open connections and exits with code 1.
 */
function registerShutdown(server: Server, db: Db): void {
  let shuttingDown = false;

  const forceExit = (): void => {
    server.closeAllConnections();
    closeDatabase(db);
    process.exit(1);
  };

  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) {
      console.warn(`Received ${signal} again, forcing exit`);
      forceExit();
      return;
    }
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down...`);

    // unref: the timer alone must not keep the process alive once everything else has closed.
    const timeout = setTimeout(() => {
      console.error(`Shutdown did not finish within ${SHUTDOWN_TIMEOUT_MS} ms, forcing exit`);
      forceExit();
    }, SHUTDOWN_TIMEOUT_MS).unref();

    // Since Node 19, close() also drops idle keep-alive connections, so it doesn't wait on them.
    server.close((error) => {
      clearTimeout(timeout);
      closeDatabase(db);
      if (error) {
        console.error('Error while closing the server:', error);
        process.exitCode = 1;
        return;
      }
      console.log('Shutdown complete');
      // No process.exit(): the process ends on its own once nothing is left running,
      // which also lets pending log output flush.
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

function main(): void {
  const env = loadEnv();
  const db = openDatabase(env.dbPath);

  try {
    const applied = runMigrations(db);
    if (applied.length > 0) {
      console.log(`Applied ${applied.length} migration(s): ${applied.join(', ')}`);
    }
  } catch (error) {
    closeDatabase(db);
    throw error;
  }

  const { app } = buildContainer({ env, db });

  // Express 5 passes listen errors (e.g. EADDRINUSE) to this callback instead of throwing.
  const server = app.listen(env.port, (error) => {
    if (error) {
      console.error(`Failed to listen on port ${env.port}:`, error);
      closeDatabase(db);
      process.exitCode = 1;
      return;
    }
    console.log(`API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  registerShutdown(server, db);
}

try {
  main();
} catch (error) {
  console.error('Failed to start the server:', error);
  process.exitCode = 1;
}
