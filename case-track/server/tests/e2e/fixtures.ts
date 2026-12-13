/**
 * Deterministic SYNTHETIC fixtures for browser tests.
 *
 * These records are fictional and exist only to exercise pagination and CRUD
 * flows. They are never written to a developer's normal database.
 */
import type { CasePriority, CaseRecord, CaseStatus } from '../../src/types';

export const SYNTHETIC_CASE_COUNT = 27;

export function syntheticCaseTitle(number: number): string {
  return `SYNTHETIC — Case ${String(number).padStart(2, '0')}`;
}

function statusFor(number: number): CaseStatus {
  if (number <= 12) {
    return 'open';
  }
  if (number <= 20) {
    return 'in progress';
  }
  return 'closed';
}

const PRIORITIES: readonly CasePriority[] = ['low', 'medium', 'high'];

/**
 * 27 records → three pages at the default page size of 10. The newest record
 * (number 27) sorts first under `createdAt DESC`. Numbers 1–12 are open,
 * 13–20 are in progress, and 21–27 are closed.
 */
export function buildSyntheticCases(): CaseRecord[] {
  return Array.from({ length: SYNTHETIC_CASE_COUNT }, (_, index) => {
    const number = index + 1;
    // A fixed past date keeps "newest first" stable when tests create a case.
    const timestamp = new Date(Date.UTC(2020, 0, 1, 0, number)).toISOString();
    return {
      id: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
      title: syntheticCaseTitle(number),
      description: `Synthetic browser-test record ${number}. No real data.`,
      status: statusFor(number),
      priority: PRIORITIES[index % PRIORITIES.length] ?? 'medium',
      createdAt: timestamp,
      updatedAt: timestamp,
    } satisfies CaseRecord;
  });
}

export function resetStore(store: Map<string, CaseRecord>): void {
  store.clear();
  for (const record of buildSyntheticCases()) {
    store.set(record.id, record);
  }
}
