import '../load-env';
import { Pool } from 'pg';
import { join } from 'node:path';
import { loadDatabaseUrl } from '../config';
import { runMigrations } from './migrate';

const MIGRATIONS_DIR = join(__dirname, '..', '..', 'migrations');

async function main(): Promise<void> {
  const databaseUrl = loadDatabaseUrl();
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    const applied = await runMigrations(pool, MIGRATIONS_DIR);
    if (applied.length === 0) {
      console.log('[migrate] No pending migrations.');
    } else {
      console.log(`[migrate] Applied ${applied.length} migration(s): ${applied.join(', ')}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`[migrate] Failed: ${message}`);
  process.exit(1);
});
