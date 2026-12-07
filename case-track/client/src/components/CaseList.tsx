import type { Case } from '../types';
import { PriorityBadge, StatusBadge } from './Badges';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

interface CaseListProps {
  cases: Case[];
  onSelect: (id: string) => void;
}

export function CaseList({ cases, onSelect }: CaseListProps) {
  return (
    <ul className="case-list">
      {cases.map((record) => (
        <li key={record.id}>
          <button
            type="button"
            className="case-card"
            onClick={() => onSelect(record.id)}
            aria-label={`Open case: ${record.title}`}
          >
            <span className="case-card-title">{record.title}</span>
            <span className="case-card-meta">
              <StatusBadge status={record.status} />
              <PriorityBadge priority={record.priority} />
              <time dateTime={record.createdAt}>{formatDate(record.createdAt)}</time>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
