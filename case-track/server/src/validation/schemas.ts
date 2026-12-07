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

export const listQuerySchema = z.object({
  status: statusSchema.optional(),
});

export type CreateCaseBody = z.infer<typeof createCaseBodySchema>;
export type UpdateCaseBody = z.infer<typeof updateCaseBodySchema>;
