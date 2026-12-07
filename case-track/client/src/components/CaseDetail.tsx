import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, api, detailsToFieldErrors, errorMessage } from '../api';
import type { Case, CasePriority, CaseStatus, UpdateCaseInput } from '../types';
import { PriorityBadge, StatusBadge } from './Badges';
import { FieldError } from './FieldError';
import { ErrorState, LoadingState } from './States';

interface CaseDetailProps {
  caseId: string;
  onBack: () => void;
  onUpdated: (updated: Case) => void;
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

export function CaseDetail({ caseId, onBack, onUpdated }: CaseDetailProps) {
  const [record, setRecord] = useState<Case | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<CasePriority>('medium');
  const [status, setStatus] = useState<CaseStatus>('open');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let stale = false;
    setRecord(null);
    setLoadError(null);
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);

    api
      .getCase(caseId)
      .then(({ case: fetched }) => {
        if (stale) {
          return;
        }
        setRecord(fetched);
        setTitle(fetched.title);
        setDescription(fetched.description ?? '');
        setPriority(fetched.priority);
        setStatus(fetched.status);
      })
      .catch((error: unknown) => {
        if (stale) {
          return;
        }
        setLoadError(errorMessage(error));
      });

    return () => {
      stale = true;
    };
  }, [caseId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting || !record) {
      return;
    }
    setSuccessMessage(null);
    setFormError(null);

    const clientErrors = validate(title, description);
    setFieldErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    const patch: UpdateCaseInput = {};
    const trimmedTitle = title.trim();
    if (trimmedTitle !== record.title) {
      patch.title = trimmedTitle;
    }
    if (description !== (record.description ?? '')) {
      patch.description = description;
    }
    if (priority !== record.priority) {
      patch.priority = priority;
    }
    if (status !== record.status) {
      patch.status = status;
    }

    if (Object.keys(patch).length === 0) {
      setSuccessMessage('No changes to save.');
      return;
    }

    setSubmitting(true);
    try {
      const { case: updated } = await api.updateCase(record.id, patch);
      setRecord(updated);
      setTitle(updated.title);
      setDescription(updated.description ?? '');
      setPriority(updated.priority);
      setStatus(updated.status);
      setSuccessMessage('Case updated.');
      onUpdated(updated);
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

  const backControls = (
    <button type="button" className="btn btn-secondary" onClick={onBack}>
      ← Back to cases
    </button>
  );

  if (loadError) {
    return (
      <section className="panel detail-panel" aria-labelledby="detail-heading">
        <div className="panel-header">
          <h2 id="detail-heading">Case details</h2>
          {backControls}
        </div>
        <ErrorState message={loadError} onRetry={() => window.location.reload()} />
      </section>
    );
  }

  if (!record) {
    return (
      <section className="panel detail-panel" aria-labelledby="detail-heading">
        <div className="panel-header">
          <h2 id="detail-heading">Case details</h2>
          {backControls}
        </div>
        <LoadingState label="Loading case…" />
      </section>
    );
  }

  return (
    <section className="panel detail-panel" aria-labelledby="detail-heading">
      <div className="panel-header">
        <h2 id="detail-heading">Case details</h2>
        {backControls}
      </div>

      <div className="detail-meta">
        <StatusBadge status={record.status} />
        <PriorityBadge priority={record.priority} />
        <span className="meta-item">
          Created <time dateTime={record.createdAt}>{record.createdAt.slice(0, 10)}</time>
        </span>
        <span className="meta-item">
          Updated <time dateTime={record.updatedAt}>{record.updatedAt.slice(0, 10)}</time>
        </span>
      </div>

      <form className="case-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="edit-title">
            Title{' '}
            <span className="required-mark" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="edit-title"
            name="title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            required
            aria-required="true"
            aria-invalid={fieldErrors.title ? true : undefined}
            aria-describedby={fieldErrors.title ? 'edit-title-error' : undefined}
          />
          <FieldError id="edit-title-error" message={fieldErrors.title} />
        </div>

        <div className="field">
          <label htmlFor="edit-description">Description</label>
          <textarea
            id="edit-description"
            name="description"
            rows={5}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            aria-invalid={fieldErrors.description ? true : undefined}
            aria-describedby={
              fieldErrors.description ? 'edit-description-error' : 'edit-description-hint'
            }
          />
          <p className="field-hint" id="edit-description-hint">
            Optional · up to 2000 characters
          </p>
          <FieldError id="edit-description-error" message={fieldErrors.description} />
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="edit-priority">Priority</label>
            <select
              id="edit-priority"
              name="priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as CasePriority)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="edit-status">Status</label>
            <select
              id="edit-status"
              name="status"
              value={status}
              onChange={(event) => setStatus(event.target.value as CaseStatus)}
              aria-invalid={fieldErrors.status ? true : undefined}
              aria-describedby={fieldErrors.status ? 'edit-status-error' : undefined}
            >
              <option value="open">Open</option>
              <option value="in progress">In progress</option>
              <option value="closed">Closed</option>
            </select>
            <FieldError id="edit-status-error" message={fieldErrors.status} />
          </div>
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
          {submitting ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </section>
  );
}
