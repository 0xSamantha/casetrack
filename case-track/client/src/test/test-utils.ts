import { vi } from 'vitest';
import type { Case, CaseListResponse, Pagination } from '../types';

/** Builds a minimal Response-like object for fetch mocks. */
export function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

/** Builds a server-shaped list response with pagination metadata. */
export function listResponse(cases: Case[], overrides: Partial<Pagination> = {}): CaseListResponse {
  const limit = overrides.limit ?? 10;
  const offset = overrides.offset ?? 0;
  const total = overrides.total ?? cases.length;
  return {
    cases,
    pagination: {
      limit,
      offset,
      total,
      hasMore: overrides.hasMore ?? offset + cases.length < total,
    },
  };
}

export function installFetchMock(): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export const sampleCases: Case[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'SYNTHETIC: Fix demo login loop',
    description: 'Synthetic record: users cannot leave the demo login screen.',
    status: 'open',
    priority: 'high',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'SYNTHETIC: Review mock weekly report',
    description: null,
    status: 'in progress',
    priority: 'medium',
    createdAt: '2026-11-02T09:30:00.000Z',
    updatedAt: '2026-11-02T09:30:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    title: 'SYNTHETIC: Archive placeholder records',
    description: 'Synthetic record: clean up made-up historical entries.',
    status: 'closed',
    priority: 'low',
    createdAt: '2026-11-03T14:15:00.000Z',
    updatedAt: '2026-11-03T14:15:00.000Z',
  },
];

export const validationErrorBody = (path: string, message: string) => ({
  error: {
    code: 'VALIDATION_ERROR',
    message: 'Request validation failed',
    details: [{ path, message }],
  },
});

export const serverErrorBody = {
  error: {
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
    details: [],
  },
};
