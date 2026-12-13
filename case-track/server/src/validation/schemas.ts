import { z } from 'zod';

export const titleSchema = z
  .string({
    error: (issue) => (issue.input === undefined ? 'Title is required' : 'Title must be a string'),
  })
  .trim()
  .min(1, 'Title cannot be blank')
  .max(120, 'Title must be 120 characters or fewer');

export const descriptionSchema = z
  .string('Description must be a string')
  .max(2000, 'Description must be 2000 characters or fewer');

export const prioritySchema = z.enum(
  ['low', 'medium', 'high'],
  'Priority must be one of: low, medium, high',
);

export const statusSchema = z.enum(
  ['open', 'in progress', 'closed'],
  'Status must be one of: open, in progress, closed',
);

export const createCaseBodySchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.optional(),
    priority: prioritySchema.optional(),
  })
  .strict();

export const updateCaseBodySchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    priority: prioritySchema.optional(),
    status: statusSchema.optional(),
  })
  .strict();

export const caseIdParamSchema = z.object({
  id: z.uuid('Case id must be a valid UUID'),
});

export const CASE_LIST_DEFAULT_LIMIT = 10;
export const CASE_LIST_MAX_LIMIT = 50;
export const CASE_LIST_DEFAULT_OFFSET = 0;

/**
 * Query-string values arrive as strings (or arrays for repeated keys). We
 * validate the raw string so decimals, signs, blank values, arrays, and
 * non-numeric values are rejected instead of coerced or clamped.
 */
function paginationValue(name: string, min: number, max?: number) {
  return z
    .string(`${name} must be a single whole number`)
    .regex(/^\d+$/, `${name} must be a non-negative whole number`)
    .transform((value) => Number(value))
    .refine((value) => Number.isSafeInteger(value), `${name} is too large`)
    .refine((value) => value >= min, `${name} must be at least ${min}`)
    .refine(
      (value) => max === undefined || value <= max,
      max === undefined ? `${name} is invalid` : `${name} must be at most ${max}`,
    );
}

export const listQuerySchema = z.object({
  status: statusSchema.optional(),
  limit: paginationValue('limit', 1, CASE_LIST_MAX_LIMIT).optional(),
  offset: paginationValue('offset', 0).optional(),
});

export type CreateCaseBody = z.infer<typeof createCaseBodySchema>;
export type UpdateCaseBody = z.infer<typeof updateCaseBodySchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
