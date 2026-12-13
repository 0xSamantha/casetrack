import type {
  ApiErrorBody,
  Case,
  CaseListResponse,
  CaseStatus,
  CreateCaseInput,
  FieldError,
  UpdateCaseInput,
} from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const EDITABLE_FIELDS = new Set(['title', 'description', 'priority', 'status']);

/** Maps server validation details onto editable form fields. */
export function detailsToFieldErrors(details: FieldError[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const detail of details) {
    const key = detail.path.replace(/^body\./, '');
    if (EDITABLE_FIELDS.has(key)) {
      result[key] = detail.message;
    }
  }
  return result;
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: ApiErrorBody | undefined;
  try {
    body = (await response.json()) as ApiErrorBody;
  } catch {
    body = undefined;
  }
  const error = body?.error;
  return new ApiError(
    response.status,
    error?.code ?? 'UNKNOWN_ERROR',
    error?.message ?? `Request failed with status ${response.status}.`,
    error?.details ?? [],
  );
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = init === undefined ? await fetch(path) : await fetch(path, init);
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Please try again.');
  }
  if (!response.ok) {
    throw await toApiError(response);
  }
  return (await response.json()) as T;
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  };
}

export interface ListCasesParams {
  status?: CaseStatus;
  limit: number;
  offset: number;
}

export const api = {
  listCases({ status, limit, offset }: ListCasesParams): Promise<CaseListResponse> {
    const query = new URLSearchParams();
    if (status !== undefined) {
      query.set('status', status);
    }
    query.set('limit', String(limit));
    query.set('offset', String(offset));
    return request<CaseListResponse>(`/api/cases?${query.toString()}`);
  },

  getCase(id: string): Promise<{ case: Case }> {
    return request<{ case: Case }>(`/api/cases/${encodeURIComponent(id)}`);
  },

  createCase(input: CreateCaseInput): Promise<{ case: Case }> {
    return request<{ case: Case }>('/api/cases', jsonInit('POST', input));
  },

  updateCase(id: string, patch: UpdateCaseInput): Promise<{ case: Case }> {
    return request<{ case: Case }>(
      `/api/cases/${encodeURIComponent(id)}`,
      jsonInit('PATCH', patch),
    );
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
