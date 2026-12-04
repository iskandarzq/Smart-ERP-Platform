// CLI: npm run db:migrate -w server
import { loadEnv } from '../config/env';
import { openDatabase } from '../db/connection';
import { runMigrations } from '../db/migrate';

const env = loadEnv();
const db = openDatabase(env.dbPath);
try {
  const applied = runMigrations(db);
  console.log(
    applied.length > 0
      ? `Applied ${applied.length} migration(s): ${applied.join(', ')}`
      : 'Database schema is up to date.',
  );
} finally {
  db.close();
}
