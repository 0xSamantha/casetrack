import { randomUUID } from 'node:crypto';
import type {
  CaseListResult,
  CaseRecord,
  CaseRepository,
  CreateCaseInput,
  ListCasesInput,
  UpdateCaseInput,
} from '../../src/types';

export function makeCase(overrides: Partial<CaseRecord> = {}): CaseRecord {
  return {
    id: randomUUID(),
    title: 'Synthetic test case',
    description: 'A synthetic description for testing.',
    status: 'open',
    priority: 'medium',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export interface FakeCaseRepository extends CaseRepository {
  readonly store: Map<string, CaseRecord>;
}

/**
 * In-memory CaseRepository used by unit tests so validation, routing, and
 * error handling can be tested without PostgreSQL. Persistence behavior is
 * covered by tests/integration against a real database.
 */
export function createFakeRepo(seed: CaseRecord[] = []): FakeCaseRepository {
  const store = new Map<string, CaseRecord>();
  for (const record of seed) {
    store.set(record.id, record);
  }

  return {
    store,
    async ping(): Promise<void> {
      /* always healthy */
    },
    async list({ status, limit, offset }: ListCasesInput): Promise<CaseListResult> {
      const all = [...store.values()].sort(
        (a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
      );
      const filtered = status ? all.filter((record) => record.status === status) : all;
      return {
        cases: filtered.slice(offset, offset + limit),
        total: filtered.length,
      };
    },
    async getById(id: string): Promise<CaseRecord | null> {
      return store.get(id) ?? null;
    },
    async create(input: CreateCaseInput): Promise<CaseRecord> {
      const now = new Date().toISOString();
      const record: CaseRecord = {
        id: randomUUID(),
        title: input.title,
        description: input.description ?? null,
        status: 'open',
        priority: input.priority ?? 'medium',
        createdAt: now,
        updatedAt: now,
      };
      store.set(record.id, record);
      return record;
    },
    async update(id: string, input: UpdateCaseInput): Promise<CaseRecord | null> {
      const existing = store.get(id);
      if (!existing) {
        return null;
      }
      const updated: CaseRecord = {
        ...existing,
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        updatedAt: new Date().toISOString(),
      };
      store.set(id, updated);
      return updated;
    },
  };
}
