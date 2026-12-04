import fs from 'node:fs';
import path from 'node:path';
import type { Db } from './connection';

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Applies every `.sql` file in `migrationsDir` that hasn't run yet, in filename order
 * (hence the zero-padded `001_` prefixes). Each file runs in its own transaction together
 * with its bookkeeping row, so a failing migration leaves no partial schema behind.
 * Returns the names of the migrations applied by this call.
 */
export function runMigrations(db: Db, migrationsDir: string = MIGRATIONS_DIR): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT NOT NULL PRIMARY KEY,
      applied_at TEXT NOT NULL
    ) STRICT
  `);

  const applied = new Set(
    db
      .prepare<[], { name: string }>('SELECT name FROM schema_migrations')
      .all()
      .map((row) => row.name),
  );
  const pending = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql') && !applied.has(file))
    .sort();

  const record = db.prepare<[string, string]>(
    'INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)',
  );
  for (const name of pending) {
    const sql = fs.readFileSync(path.join(migrationsDir, name), 'utf8');
    db.transaction(() => {
      db.exec(sql);
      record.run(name, new Date().toISOString());
    })();
  }
  return pending;
}
