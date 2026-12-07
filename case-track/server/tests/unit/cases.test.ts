import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import type { CaseRepository } from '../../src/types';
import { createFakeRepo, makeCase } from '../helpers/fake-case-repo';

function buildApp(repo: CaseRepository = createFakeRepo()) {
  return createApp({ repo, corsOrigin: 'http://localhost:5173' });
}

describe('cases API - create', () => {
  it('creates a case with valid input and server-generated fields', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .send({
        title: '  Investigate widget timeout  ',
        description: 'Synthetic notes.',
        priority: 'high',
      })
      .expect(201);

    const created = response.body.case;
    expect(created.title).toBe('Investigate widget timeout');
    expect(created.description).toBe('Synthetic notes.');
    expect(created.priority).toBe('high');
    expect(created.status).toBe('open');
    expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect(created.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(created.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('applies default status and priority when omitted', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .send({ title: 'Minimal case' })
      .expect(201);

    expect(response.body.case.status).toBe('open');
    expect(response.body.case.priority).toBe('medium');
    expect(response.body.case.description).toBeNull();
  });

  it('rejects a missing title', async () => {
    const app = buildApp();
    const response = await request(app).post('/api/cases').send({}).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.some((d: { path: string }) => d.path === 'title')).toBe(
      true,
    );
  });

  it('rejects a blank title', async () => {
    const app = buildApp();
    const response = await request(app).post('/api/cases').send({ title: '   ' }).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a title longer than 120 characters', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .send({ title: 'x'.repeat(121) })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(
      response.body.error.details.some((d: { message: string }) => d.message.includes('120')),
    ).toBe(true);
  });

  it('accepts a title of exactly 120 characters', async () => {
    const app = buildApp();
    await request(app)
      .post('/api/cases')
      .send({ title: 'x'.repeat(120) })
      .expect(201);
  });

  it('rejects a description longer than 2000 characters', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .send({ title: 'Valid title', description: 'd'.repeat(2001) })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an invalid priority', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .send({ title: 'Valid title', priority: 'urgent' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects status on create (unknown field)', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .send({ title: 'Valid title', status: 'closed' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(response.body.error.details)).toContain('status');
  });

  it('rejects unknown fields', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .send({ title: 'Valid title', owner: 'someone' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(response.body.error)).toContain('owner');
  });

  it('rejects id, createdAt, and updatedAt on create', async () => {
    const app = buildApp();
    for (const field of ['id', 'createdAt', 'updatedAt']) {
      const response = await request(app)
        .post('/api/cases')
        .send({ title: 'Valid title', [field]: 'injected' })
        .expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error)).toContain(field);
    }
  });

  it('rejects invalid JSON with 400 INVALID_JSON', async () => {
    const app = buildApp();
    const response = await request(app)
      .post('/api/cases')
      .set('Content-Type', 'application/json')
      .send('{"title": ')
      .expect(400);

    expect(response.body.error.code).toBe('INVALID_JSON');
    expect(response.body.error.message).not.toContain('SyntaxError');
  });
});

describe('cases API - list and filter', () => {
  it('lists all cases', async () => {
    const app = buildApp(
      createFakeRepo([
        makeCase({ title: 'Open one', status: 'open', createdAt: '2026-01-03T00:00:00.000Z' }),
        makeCase({ title: 'Done one', status: 'closed', createdAt: '2026-01-01T00:00:00.000Z' }),
        makeCase({
          title: 'WIP one',
          status: 'in progress',
          createdAt: '2026-01-02T00:00:00.000Z',
        }),
      ]),
    );

    const response = await request(app).get('/api/cases').expect(200);
    expect(response.body.cases).toHaveLength(3);
    expect(response.body.cases.map((c: { title: string }) => c.title)).toEqual([
      'Open one',
      'WIP one',
      'Done one',
    ]);
    expect(Object.keys(response.body.cases[0]).sort()).toEqual([
      'createdAt',
      'description',
      'id',
      'priority',
      'status',
      'title',
      'updatedAt',
    ]);
  });

  it('filters by a valid status', async () => {
    const app = buildApp(
      createFakeRepo([
        makeCase({ title: 'Open A', status: 'open' }),
        makeCase({ title: 'Closed B', status: 'closed' }),
        makeCase({ title: 'Open C', status: 'open' }),
      ]),
    );

    const response = await request(app).get('/api/cases?status=open').expect(200);
    expect(response.body.cases).toHaveLength(2);
    expect(response.body.cases.every((c: { status: string }) => c.status === 'open')).toBe(true);
  });

  it('rejects an invalid status filter', async () => {
    const app = buildApp();
    const response = await request(app).get('/api/cases?status=archived').expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.some((d: { path: string }) => d.path === 'status')).toBe(
      true,
    );
  });

  it('returns an empty list when nothing matches', async () => {
    const app = buildApp(createFakeRepo([makeCase({ status: 'closed' })]));
    const response = await request(app).get('/api/cases?status=open').expect(200);
    expect(response.body.cases).toEqual([]);
  });
});

describe('cases API - get one', () => {
  it('returns a single case by id', async () => {
    const seeded = makeCase({ title: 'Fetch me' });
    const app = buildApp(createFakeRepo([seeded]));

    const response = await request(app).get(`/api/cases/${seeded.id}`).expect(200);
    expect(response.body.case).toEqual(seeded);
  });

  it('returns 404 for a valid UUID that does not exist', async () => {
    const app = buildApp();
    const response = await request(app)
      .get('/api/cases/00000000-0000-4000-8000-000000000000')
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.message).toBe('Case not found');
  });

  it('returns 400 for an invalid UUID', async () => {
    const app = buildApp();
    const response = await request(app).get('/api/cases/not-a-uuid').expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.some((d: { path: string }) => d.path === 'id')).toBe(true);
  });
});

describe('cases API - patch', () => {
  it('updates provided fields', async () => {
    const seeded = makeCase({ title: 'Before', status: 'open', priority: 'low' });
    const app = buildApp(createFakeRepo([seeded]));

    const response = await request(app)
      .patch(`/api/cases/${seeded.id}`)
      .send({ title: 'After', priority: 'high', status: 'in progress' })
      .expect(200);

    expect(response.body.case.title).toBe('After');
    expect(response.body.case.priority).toBe('high');
    expect(response.body.case.status).toBe('in progress');
  });

  it('preserves omitted fields on a partial patch', async () => {
    const seeded = makeCase({
      title: 'Keep me',
      description: 'Keep this description',
      status: 'in progress',
      priority: 'high',
    });
    const app = buildApp(createFakeRepo([seeded]));

    const response = await request(app)
      .patch(`/api/cases/${seeded.id}`)
      .send({ priority: 'low' })
      .expect(200);

    expect(response.body.case.priority).toBe('low');
    expect(response.body.case.title).toBe('Keep me');
    expect(response.body.case.description).toBe('Keep this description');
    expect(response.body.case.status).toBe('in progress');
  });

  it('sets updatedAt to a newer time', async () => {
    const seeded = makeCase();
    const app = buildApp(createFakeRepo([seeded]));
    const before = Date.now();

    await new Promise((resolve) => setTimeout(resolve, 15));
    const response = await request(app)
      .patch(`/api/cases/${seeded.id}`)
      .send({ title: 'Touched' })
      .expect(200);

    const updatedAt = new Date(response.body.case.updatedAt).getTime();
    expect(updatedAt).toBeGreaterThanOrEqual(before);
    expect(updatedAt).toBeGreaterThan(new Date(seeded.updatedAt).getTime());
  });

  it('rejects invalid values', async () => {
    const seeded = makeCase();
    const app = buildApp(createFakeRepo([seeded]));

    const cases: Array<Record<string, unknown>> = [
      { title: '' },
      { title: 'x'.repeat(121) },
      { description: 'd'.repeat(2001) },
      { priority: 'urgent' },
      { status: 'archived' },
    ];
    for (const body of cases) {
      const response = await request(app).patch(`/api/cases/${seeded.id}`).send(body).expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects id, createdAt, and updatedAt on patch', async () => {
    const seeded = makeCase();
    const app = buildApp(createFakeRepo([seeded]));

    for (const field of ['id', 'createdAt', 'updatedAt']) {
      const response = await request(app)
        .patch(`/api/cases/${seeded.id}`)
        .send({ [field]: 'injected' })
        .expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error)).toContain(field);
    }
  });

  it('returns 404 when patching a missing case', async () => {
    const app = buildApp();
    const response = await request(app)
      .patch('/api/cases/00000000-0000-4000-8000-000000000000')
      .send({ title: 'Nope' })
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for an invalid UUID', async () => {
    const app = buildApp();
    await request(app).patch('/api/cases/nope').send({ title: 'x' }).expect(400);
  });

  it('rejects invalid JSON', async () => {
    const seeded = makeCase();
    const app = buildApp(createFakeRepo([seeded]));
    const response = await request(app)
      .patch(`/api/cases/${seeded.id}`)
      .set('Content-Type', 'application/json')
      .send('{oops')
      .expect(400);

    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});

describe('health and misc', () => {
  it('GET /api/health returns ok', async () => {
    const app = buildApp();
    const response = await request(app).get('/api/health').expect(200);
    expect(response.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const app = buildApp();
    const response = await request(app).get('/api/nope').expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('sets CORS headers from the configured origin', async () => {
    const app = buildApp();
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});
