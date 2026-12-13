export type CaseStatus = 'open' | 'in progress' | 'closed';
export type CasePriority = 'low' | 'medium' | 'high';

export const CASE_STATUSES: readonly CaseStatus[] = ['open', 'in progress', 'closed'];
export const CASE_PRIORITIES: readonly CasePriority[] = ['low', 'medium', 'high'];

export interface CaseRecord {
  id: string;
  title: string;
  description: string | null;
  status: CaseStatus;
  priority: CasePriority;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCaseInput {
  title: string;
  description?: string;
  priority?: CasePriority;
}

export interface UpdateCaseInput {
  title?: string;
  description?: string;
  priority?: CasePriority;
  status?: CaseStatus;
}

export interface ListCasesInput {
  status?: CaseStatus;
  limit: number;
  offset: number;
}

export interface CaseListResult {
  cases: CaseRecord[];
  total: number;
}

export interface FieldError {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details: FieldError[];
  };
}

export interface CaseRepository {
  ping(): Promise<void>;
  list(input: ListCasesInput): Promise<CaseListResult>;
  getById(id: string): Promise<CaseRecord | null>;
  create(input: CreateCaseInput): Promise<CaseRecord>;
  update(id: string, input: UpdateCaseInput): Promise<CaseRecord | null>;
}
