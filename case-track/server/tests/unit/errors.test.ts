import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import type { CaseRepository } from '../../src/types';
import { createFakeRepo } from '../helpers/fake-case-repo';

function buildApp(repo: CaseRepository) {
  return createApp({ repo, corsOrigin: '*' });
}

describe('safe server error responses', () => {
  it('returns a generic 500 without raw database errors or stack traces', async () => {
    const rawMessage =
      'password=hunter2 leaked by relation "secret_table" at Object.query (/app/index.js:1:1)';
    const failingRepo: CaseRepository = {
      ...createFakeRepo(),
      async list() {
        throw new Error(rawMessage);
      },
    };
    const app = buildApp(failingRepo);

    const response = await request(app).get('/api/cases').expect(500);

    const serialized = JSON.stringify(response.body);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(response.body.error.message).toBe('An unexpected error occurred');
    expect(serialized).not.toContain('hunter2');
    expect(serialized).not.toContain('secret_table');
    expect(serialized).not.toContain('index.js');
    expect(serialized).not.toContain('at Object');
    expect(serialized.toLowerCase()).not.toContain('stack');
  });

  it('returns a generic 500 when create fails unexpectedly', async () => {
    const failingRepo: CaseRepository = {
      ...createFakeRepo(),
      async create() {
        throw new Error('INSERT failed: duplicate detail with sensitive=1');
      },
    };
    const app = buildApp(failingRepo);

    const response = await request(app).post('/api/cases').send({ title: 'Whatever' }).expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('sensitive');
    expect(JSON.stringify(response.body)).not.toContain('INSERT failed');
  });

  it('returns a generic 500 when patch fails unexpectedly', async () => {
    const failingRepo: CaseRepository = {
      ...createFakeRepo(),
      async update() {
        throw new Error('UPDATE broke: connection string postgres://user:pw@host/db');
      },
    };
    const app = buildApp(failingRepo);

    const response = await request(app)
      .patch('/api/cases/00000000-0000-4000-8000-000000000000')
      .send({ title: 'Whatever' })
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('pw@host');
    expect(JSON.stringify(response.body)).not.toContain('UPDATE broke');
  });

  it('returns 503 from health when the database is unreachable', async () => {
    const failingRepo: CaseRepository = {
      ...createFakeRepo(),
      async ping() {
        throw new Error('ECONNREFUSED 127.0.0.1:5432');
      },
    };
    const app = buildApp(failingRepo);

    const response = await request(app).get('/api/health').expect(503);
    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(JSON.stringify(response.body)).not.toContain('ECONNREFUSED');
  });
});
