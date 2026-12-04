// CLI: npm run db:seed -w server
// Resets all orders to the demo set. Seeding only ever happens through this script.
import { loadEnv } from '../config/env';
import { openDatabase } from '../db/connection';
import { runMigrations } from '../db/migrate';
import { seedOrders } from '../db/seed';

const env = loadEnv();
const db = openDatabase(env.dbPath);
try {
  runMigrations(db);
  const count = seedOrders(db, new Date());
  console.log(`Seeded ${count} orders into ${env.dbPath}`);
} finally {
  db.close();
}
