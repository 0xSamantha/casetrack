/**
 * Integration tests against a REAL PostgreSQL instance.
 *
 * Requires TEST_DATABASE_URL (preferred) or DATABASE_URL pointing at a
 * disposable database. The user must be able to run migrations and TRUNCATE
 * the cases table (use the database owner, not the least-privilege app role).
 *
 * When no database URL is configured these tests are skipped with a warning.
 */
import { join } from 'node:path';
import request from 'supertest';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { runMigrations } from '../../src/db/migrate';
import { PgCaseRepository } from '../../src/repo/pg-case-repo';

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

if (!databaseUrl) {
  console.warn(
    '[integration] SKIPPED: set TEST_DATABASE_URL (or DATABASE_URL) to run these tests against real PostgreSQL.',
  );
}

const describeWithPg = databaseUrl ? describe : describe.skip;

describeWithPg('cases API against real PostgreSQL', () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl, max: 2 });
    await runMigrations(pool, join(__dirname, '..', '..', 'migrations'));
    await pool.query('TRUNCATE cases');
    app = createApp({ repo: new PgCaseRepository(pool), corsOrigin: '*' });
  });

  afterAll(async () => {
    if (pool) {
      await pool.query('TRUNCATE cases');
      await pool.end();
    }
  });

  it('create → list → get → update → filter', async () => {
    const created = await request(app)
      .post('/api/cases')
      .send({
        title: 'SYNTHETIC integration case',
        description: 'Synthetic record created by the integration test.',
        priority: 'high',
      })
      .expect(201);
    const id: string = created.body.case.id;
    expect(created.body.case.status).toBe('open');

    const list = await request(app).get('/api/cases').expect(200);
    expect(list.body.cases.some((c: { id: string }) => c.id === id)).toBe(true);

    const fetched = await request(app).get(`/api/cases/${id}`).expect(200);
    expect(fetched.body.case.title).toBe('SYNTHETIC integration case');
    expect(fetched.body.case.priority).toBe('high');
    expect(fetched.body.case.description).toContain('Synthetic record');

    await new Promise((resolve) => setTimeout(resolve, 15));
    const patched = await request(app)
      .patch(`/api/cases/${id}`)
      .send({ status: 'in progress', title: 'SYNTHETIC integration case (updated)' })
      .expect(200);
    expect(patched.body.case.status).toBe('in progress');
    expect(patched.body.case.title).toBe('SYNTHETIC integration case (updated)');
    expect(new Date(patched.body.case.updatedAt).getTime()).toBeGreaterThan(
      new Date(fetched.body.case.updatedAt).getTime(),
    );
    expect(patched.body.case.description).toBe(fetched.body.case.description);
    expect(patched.body.case.priority).toBe('high');

    const inProgress = await request(app).get('/api/cases?status=in progress').expect(200);
    expect(inProgress.body.cases.some((c: { id: string }) => c.id === id)).toBe(true);

    const closed = await request(app).get('/api/cases?status=closed').expect(200);
    expect(closed.body.cases.some((c: { id: string }) => c.id === id)).toBe(false);
  });

  it('stores quotes and special characters via parameterized SQL', async () => {
    const nastyTitle = "Robert'); DROP TABLE cases;-- (synthetic)";
    const created = await request(app).post('/api/cases').send({ title: nastyTitle }).expect(201);

    const fetched = await request(app).get(`/api/cases/${created.body.case.id}`).expect(200);
    expect(fetched.body.case.title).toBe(nastyTitle);

    // Table still exists and the row is retrievable.
    await request(app).get('/api/cases').expect(200);
  });

  it('enforces database-level constraints on status and priority', async () => {
    const created = await request(app)
      .post('/api/cases')
      .send({ title: 'SYNTHETIC constraint check' })
      .expect(201);

    await expect(
      pool.query('UPDATE cases SET status = $1 WHERE id = $2', ['bogus', created.body.case.id]),
    ).rejects.toThrow(/cases_status_valid/);

    await expect(
      pool.query('UPDATE cases SET priority = $1 WHERE id = $2', ['urgent', created.body.case.id]),
    ).rejects.toThrow(/cases_priority_valid/);
  });

  it('returns 404 after a case is not found in the database', async () => {
    const response = await request(app)
      .get('/api/cases/00000000-0000-4000-8000-000000000000')
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('paginates with a filtered total and stable ordering', async () => {
    await pool.query('TRUNCATE cases');

    for (let index = 1; index <= 25; index += 1) {
      const status = index <= 12 ? 'open' : index <= 20 ? 'in progress' : 'closed';
      const createdAt = new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString();
      await pool.query(
        `INSERT INTO cases (title, description, status, priority, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $5)`,
        [
          `SYNTHETIC — Page case ${String(index).padStart(2, '0')}`,
          'Synthetic pagination fixture.',
          status,
          'medium',
          createdAt,
        ],
      );
    }

    const firstPage = await request(app).get('/api/cases?limit=10&offset=0').expect(200);
    expect(firstPage.body.cases).toHaveLength(10);
    expect(firstPage.body.cases[0].title).toBe('SYNTHETIC — Page case 25');
    expect(firstPage.body.cases[9].title).toBe('SYNTHETIC — Page case 16');
    expect(firstPage.body.pagination).toEqual({
      limit: 10,
      offset: 0,
      total: 25,
      hasMore: true,
    });

    const secondPage = await request(app).get('/api/cases?limit=10&offset=10').expect(200);
    expect(secondPage.body.cases[0].title).toBe('SYNTHETIC — Page case 15');
    expect(secondPage.body.cases[9].title).toBe('SYNTHETIC — Page case 06');
    expect(secondPage.body.pagination).toEqual({
      limit: 10,
      offset: 10,
      total: 25,
      hasMore: true,
    });

    const lastPage = await request(app).get('/api/cases?limit=10&offset=20').expect(200);
    expect(lastPage.body.cases).toHaveLength(5);
    expect(lastPage.body.cases[0].title).toBe('SYNTHETIC — Page case 05');
    expect(lastPage.body.cases[4].title).toBe('SYNTHETIC — Page case 01');
    expect(lastPage.body.pagination).toEqual({
      limit: 10,
      offset: 20,
      total: 25,
      hasMore: false,
    });

    const filtered = await request(app)
      .get('/api/cases?status=open&limit=10&offset=10')
      .expect(200);
    expect(filtered.body.cases.map((record: { title: string }) => record.title)).toEqual([
      'SYNTHETIC — Page case 02',
      'SYNTHETIC — Page case 01',
    ]);
    expect(filtered.body.pagination).toEqual({
      limit: 10,
      offset: 10,
      total: 12,
      hasMore: false,
    });
  });
});
