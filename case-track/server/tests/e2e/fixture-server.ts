/**
 * Browser-test fixture server.
 *
 * Serves the built React client and the real Express app backed by an
 * in-memory repository seeded with SYNTHETIC records. No PostgreSQL is needed
 * and no developer database is read or modified.
 */
import { join } from 'node:path';
import express from 'express';
import { createApp } from '../../src/app';
import { createFakeRepo } from '../helpers/fake-case-repo';
import { buildSyntheticCases, resetStore } from './fixtures';

const port = Number(process.env.E2E_API_PORT ?? process.env.PORT ?? '3100');
const host = process.env.E2E_API_HOST ?? '127.0.0.1';
const clientDist =
  process.env.E2E_CLIENT_DIST ?? join(__dirname, '..', '..', '..', 'client', 'dist');

const repo = createFakeRepo(buildSyntheticCases());
const app = express();

app.get('/__test__/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/__test__/reset', (_req, res) => {
  resetStore(repo.store);
  res.json({ ok: true, count: repo.store.size });
});

app.use(createApp({ repo, corsOrigin: '*', staticDir: clientDist }));

const server = app.listen(port, host, () => {
  console.log(`[e2e] fixture server listening on http://${host}:${port}`);
});

function shutdown(): void {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
