import type { Pool } from 'pg';
import type {
  CaseRecord,
  CaseRepository,
  CreateCaseInput,
  CaseStatus,
  UpdateCaseInput,
} from '../types';

interface CaseRow {
  id: string;
  title: string;
  description: string | null;
  status: CaseStatus;
  priority: CaseRecord['priority'];
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: CaseRow): CaseRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

const UPDATABLE_COLUMNS = ['title', 'description', 'priority', 'status'] as const;

export class PgCaseRepository implements CaseRepository {
  constructor(private readonly pool: Pool) {}

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  async list(status?: CaseStatus): Promise<CaseRecord[]> {
    if (status !== undefined) {
      const result = await this.pool.query<CaseRow>(
        'SELECT * FROM cases WHERE status = $1 ORDER BY created_at DESC, id ASC',
        [status],
      );
      return result.rows.map(mapRow);
    }
    const result = await this.pool.query<CaseRow>(
      'SELECT * FROM cases ORDER BY created_at DESC, id ASC',
    );
    return result.rows.map(mapRow);
  }

  async getById(id: string): Promise<CaseRecord | null> {
    const result = await this.pool.query<CaseRow>('SELECT * FROM cases WHERE id = $1', [id]);
    const row = result.rows[0];
    return row ? mapRow(row) : null;
  }

  async create(input: CreateCaseInput): Promise<CaseRecord> {
    const result = await this.pool.query<CaseRow>(
      'INSERT INTO cases (title, description, priority) VALUES ($1, $2, $3) RETURNING *',
      [input.title, input.description ?? null, input.priority ?? 'medium'],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error('Insert did not return a row');
    }
    return mapRow(row);
  }

  async update(id: string, input: UpdateCaseInput): Promise<CaseRecord | null> {
    const sets: string[] = [];
    const values: unknown[] = [];

    for (const column of UPDATABLE_COLUMNS) {
      const value = input[column];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }

    values.push(new Date());
    sets.push(`updated_at = $${values.length}`);
    values.push(id);

    const result = await this.pool.query<CaseRow>(
      `UPDATE cases SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    const row = result.rows[0];
    return row ? mapRow(row) : null;
  }
}
