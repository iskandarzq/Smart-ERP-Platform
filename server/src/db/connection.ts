import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type Db = Database.Database;

/** better-sqlite3's special filename for a throwaway database (used by tests). */
export const IN_MEMORY_DB_PATH = ':memory:';

export function openDatabase(filename: string): Db {
  const inMemory = filename === IN_MEMORY_DB_PATH;
  if (!inMemory) {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new Database(filename);
  db.pragma('foreign_keys = ON');
  if (!inMemory) {
    // Write-ahead logging lets reads continue while a write is in progress.
    db.pragma('journal_mode = WAL');
  }
  return db;
}

/** Throws if the database can't answer a trivial query (closed handle, unreadable file). */
export function pingDatabase(db: Db): void {
  db.prepare('SELECT 1').get();
}
