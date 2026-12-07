import './load-env';
import { join } from 'node:path';
import { Pool } from 'pg';
import { createApp } from './app';
import { loadServerConfig, type ServerConfig } from './config';
import { runMigrations } from './db/migrate';
import { logger } from './logger';
import { PgCaseRepository } from './repo/pg-case-repo';

// Works from both src/ (tsx) and dist/ (compiled): <server>/migrations
const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');
// <case-track>/client/dist
const CLIENT_DIST = join(__dirname, '..', '..', 'client', 'dist');

function loadConfigOrExit(): ServerConfig {
  try {
    return loadServerConfig();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown configuration error';
    logger.error('config_error', { message });
    process.exit(1);
  }
}

async function main(): Promise<void> {
  const config = loadConfigOrExit();

  // Migrations run as the database owner (DATABASE_URL) - they need DDL rights.
  const migrationPool = new Pool({ connectionString: config.databaseUrl, max: 1 });
  try {
    const applied = await runMigrations(migrationPool, MIGRATIONS_DIR);
    if (applied.length > 0) {
      logger.info('migrations_applied', { count: applied.length });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown migration error';
    logger.error('migration_failed', { message });
    await migrationPool.end();
    process.exit(1);
  }
  await migrationPool.end();

  // Runtime queries use the least-privilege role (APP_DATABASE_URL).
  const pool = new Pool({
    connectionString: config.appDatabaseUrl,
    max: 10,
  });
  // pg emits 'error' on idle pooled clients when the database goes away;
  // without a listener Node treats that as fatal and crashes the process.
  pool.on('error', (error) => {
    logger.error('db_pool_error', {
      name: error.name,
      code: (error as Error & { code?: string }).code,
    });
  });

  const repo = new PgCaseRepository(pool);
  const app = createApp({
    repo,
    corsOrigin: config.corsOrigins,
    staticDir: config.nodeEnv === 'production' ? CLIENT_DIST : undefined,
  });

  const server = app.listen(config.port, () => {
    logger.info('server_started', { port: config.port, env: config.nodeEnv });
  });

  const shutdown = (signal: string): void => {
    logger.info('server_stopping', { signal });
    server.close(() => {
      void pool.end().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void main();
