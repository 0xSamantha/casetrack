import type { CaseStatus } from '../types';

export type StatusFilterValue = 'all' | CaseStatus;

interface StatusFilterProps {
  value: StatusFilterValue;
  onChange: (value: StatusFilterValue) => void;
}

export function StatusFilter({ value, onChange }: StatusFilterProps) {
  return (
    <div className="filter-control">
      <label htmlFor="status-filter">Filter by status</label>
      <select
        id="status-filter"
        value={value}
        onChange={(event) => onChange(event.target.value as StatusFilterValue)}
      >
        <option value="all">All statuses</option>
        <option value="open">Open</option>
        <option value="in progress">In progress</option>
        <option value="closed">Closed</option>
      </select>
    </div>
  );
}
