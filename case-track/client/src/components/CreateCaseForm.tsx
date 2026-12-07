import { useState, type FormEvent, type RefObject } from 'react';
import { ApiError, api, detailsToFieldErrors, errorMessage } from '../api';
import type { Case, CasePriority } from '../types';
import { FieldError } from './FieldError';

interface CreateCaseFormProps {
  onCreated: (created: Case) => void;
  titleInputRef?: RefObject<HTMLInputElement | null>;
}

function validate(title: string, description: string): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    errors.title = 'Title is required.';
  } else if (trimmedTitle.length > 120) {
    errors.title = 'Title must be 120 characters or fewer.';
  }
  if (description.length > 2000) {
    errors.description = 'Description must be 2000 characters or fewer.';
  }
  return errors;
}

export function CreateCaseForm({ onCreated, titleInputRef }: CreateCaseFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<CasePriority>('medium');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) {
      return;
    }
    setSuccessMessage(null);
    setFormError(null);

    const clientErrors = validate(title, description);
    setFieldErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const trimmedTitle = title.trim();
      const trimmedDescription = description.trim();
      const { case: created } = await api.createCase({
        title: trimmedTitle,
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
        priority,
      });
      setTitle('');
      setDescription('');
      setPriority('medium');
      setSuccessMessage(`Case created: ${created.title}`);
      onCreated(created);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
        const mapped = detailsToFieldErrors(error.details);
        setFieldErrors(mapped);
        if (Object.keys(mapped).length === 0) {
          setFormError(error.message);
        }
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel form-panel" aria-labelledby="create-heading">
      <div className="panel-header">
        <h2 id="create-heading">New case</h2>
      </div>
      <form className="case-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="case-title">
            Title{' '}
            <span className="required-mark" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="case-title"
            name="title"
            type="text"
            ref={titleInputRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            required
            aria-required="true"
            aria-invalid={fieldErrors.title ? true : undefined}
            aria-describedby={fieldErrors.title ? 'case-title-error' : undefined}
          />
          <FieldError id="case-title-error" message={fieldErrors.title} />
        </div>

        <div className="field">
          <label htmlFor="case-description">Description</label>
          <textarea
            id="case-description"
            name="description"
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            aria-invalid={fieldErrors.description ? true : undefined}
            aria-describedby={
              fieldErrors.description ? 'case-description-error' : 'case-description-hint'
            }
          />
          <p className="field-hint" id="case-description-hint">
            Optional · up to 2000 characters
          </p>
          <FieldError id="case-description-error" message={fieldErrors.description} />
        </div>

        <div className="field">
          <label htmlFor="case-priority">Priority</label>
          <select
            id="case-priority"
            name="priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value as CasePriority)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        {successMessage ? (
          <p className="form-success" role="status">
            {successMessage}
          </p>
        ) : null}

        <button type="submit" className="btn" disabled={submitting} aria-busy={submitting}>
          {submitting ? 'Creating…' : 'Create case'}
        </button>
      </form>
    </section>
  );
}
