export function LoadingState({ label }: { label: string }) {
  return (
    <div className="state-block" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="state-block state-error" role="alert">
      <h3>Something went wrong</h3>
      <p>{message}</p>
      <button type="button" className="btn btn-secondary" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="state-block">
      <h3>No cases yet</h3>
      <p>Create your first case with the form.</p>
      <button type="button" className="btn" onClick={onCreate}>
        Create a case
      </button>
    </div>
  );
}

export function NoMatchState({ onClear }: { onClear: () => void }) {
  return (
    <div className="state-block">
      <h3>No matching cases</h3>
      <p>No cases match the selected status filter.</p>
      <button type="button" className="btn btn-secondary" onClick={onClear}>
        Clear filter
      </button>
    </div>
  );
}
