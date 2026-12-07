import type { CasePriority, CaseStatus } from '../types';

export function StatusBadge({ status }: { status: CaseStatus }) {
  const slug = status.replace(/\s+/g, '-');
  return <span className={`badge badge-status badge-status-${slug}`}>{status}</span>;
}

export function PriorityBadge({ priority }: { priority: CasePriority }) {
  return <span className={`badge badge-priority badge-priority-${priority}`}>{priority}</span>;
}
