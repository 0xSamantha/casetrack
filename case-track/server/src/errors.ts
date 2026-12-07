import type { ZodError } from 'zod';
import type { FieldError } from './types';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = 'HttpError';
  }

  toResponseBody(): { error: { code: string; message: string; details: FieldError[] } } {
    return {
      error: { code: this.code, message: this.message, details: this.details },
    };
  }
}

export function validationError(
  details: FieldError[],
  message = 'Request validation failed',
): HttpError {
  return new HttpError(400, 'VALIDATION_ERROR', message, details);
}

export function notFoundError(message = 'Case not found'): HttpError {
  return new HttpError(404, 'NOT_FOUND', message);
}

export function jsonParseError(): HttpError {
  return new HttpError(400, 'INVALID_JSON', 'Request body is not valid JSON');
}

export function internalError(): HttpError {
  return new HttpError(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
}

export function toFieldErrors(error: ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}
