import type { Pagination } from '../types';

interface PaginationControlsProps {
  pagination: Pagination;
  pageCount: number;
  onPrevious: () => void;
  onNext: () => void;
}

export function PaginationControls({
  pagination,
  pageCount,
  onPrevious,
  onNext,
}: PaginationControlsProps) {
  const { offset, total, hasMore } = pagination;
  const from = total === 0 ? 0 : offset + 1;
  const to = offset + pageCount;

  return (
    <nav className="pagination" aria-label="Case pagination">
      <button
        type="button"
        className="btn btn-secondary"
        onClick={onPrevious}
        disabled={offset === 0}
        aria-label="Previous page"
      >
        Previous
      </button>
      <p className="pagination-range" aria-live="polite">
        Showing {from}–{to} of {total}
      </p>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={onNext}
        disabled={!hasMore}
        aria-label="Next page"
      >
        Next
      </button>
    </nav>
  );
}
