import { join } from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import express from 'express';
import type { z } from 'zod';
import {
  HttpError,
  internalError,
  jsonParseError,
  notFoundError,
  toFieldErrors,
  validationError,
} from './errors';
import { logger } from './logger';
import type { CaseRepository } from './types';
import {
  CASE_LIST_DEFAULT_LIMIT,
  CASE_LIST_DEFAULT_OFFSET,
  caseIdParamSchema,
  createCaseBodySchema,
  listQuerySchema,
  updateCaseBodySchema,
} from './validation/schemas';

export interface AppOptions {
  repo: CaseRepository;
  /** Allowed CORS origin(s): a single origin, a list, or '*'. */
  corsOrigin: string | string[];
  /** Absolute path to the built client. When provided, it is served statically. */
  staticDir?: string;
}

function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw validationError(toFieldErrors(result.error));
  }
  return result.data;
}

function requireJsonObject(body: unknown): unknown {
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError([{ path: 'body', message: 'Request body must be a JSON object' }]);
  }
  return body;
}

export function createApp(options: AppOptions): express.Express {
  const { repo, corsOrigin, staticDir } = options;
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: corsOrigin, methods: ['GET', 'POST', 'PATCH', 'OPTIONS'] }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await repo.ping();
      res.json({ status: 'ok', db: 'up' });
    } catch {
      res.status(503).json({
        error: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable', details: [] },
      });
    }
  });

  app.get('/api/cases', async (req, res, next) => {
    try {
      const query = parseOrThrow(listQuerySchema, req.query);
      const limit = query.limit ?? CASE_LIST_DEFAULT_LIMIT;
      const offset = query.offset ?? CASE_LIST_DEFAULT_OFFSET;
      const { cases, total } = await repo.list({ status: query.status, limit, offset });
      res.json({
        cases,
        pagination: {
          limit,
          offset,
          total,
          hasMore: offset + cases.length < total,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/cases', async (req, res, next) => {
    try {
      const body = parseOrThrow(createCaseBodySchema, requireJsonObject(req.body));
      const created = await repo.create(body);
      res.status(201).json({ case: created });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/cases/:id', async (req, res, next) => {
    try {
      const params = parseOrThrow(caseIdParamSchema, req.params);
      const found = await repo.getById(params.id);
      if (!found) {
        throw notFoundError();
      }
      res.json({ case: found });
    } catch (error) {
      next(error);
    }
  });

  app.patch('/api/cases/:id', async (req, res, next) => {
    try {
      const params = parseOrThrow(caseIdParamSchema, req.params);
      const body = parseOrThrow(updateCaseBodySchema, requireJsonObject(req.body));
      const updated = await repo.update(params.id, body);
      if (!updated) {
        throw notFoundError();
      }
      res.json({ case: updated });
    } catch (error) {
      next(error);
    }
  });

  // Unknown /api/* routes return JSON 404s (registered after the API routes).
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'API route not found', details: [] },
    });
  });

  if (staticDir) {
    app.use(express.static(staticDir));
    app.get(/^\/(?!api\/).*$/, (_req, res) => {
      res.sendFile(join(staticDir, 'index.html'));
    });
  }

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (error instanceof HttpError) {
      if (error.status >= 500) {
        logger.error('request_failed', { code: error.code, status: error.status });
      }
      res.status(error.status).json(error.toResponseBody());
      return;
    }

    const err = error as { type?: string; body?: unknown };
    if (err.type === 'entity.parse.failed' || (error instanceof SyntaxError && 'body' in error)) {
      res.status(400).json(jsonParseError().toResponseBody());
      return;
    }

    // Never include raw error messages, database details, or stack traces.
    logger.error('unhandled_error', {
      name: error instanceof Error ? error.name : 'UnknownError',
      code: typeof err.type === 'string' ? err.type : undefined,
    });
    res.status(500).json(internalError().toResponseBody());
  });

  return app;
}
