export type CaseStatus = 'open' | 'in progress' | 'closed';
export type CasePriority = 'low' | 'medium' | 'high';

export interface Case {
  id: string;
  title: string;
  description: string | null;
  status: CaseStatus;
  priority: CasePriority;
  createdAt: string;
  updatedAt: string;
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
