/**
 * SYNTHETIC SEED DATA ONLY.
 *
 * Inserts clearly-marked demo cases for local development.
 * All titles are prefixed with "SYNTHETIC" so they are never mistaken for
 * real work data. Contains no PHI, customer data, or real-world records.
 */
import '../load-env';
import { Pool } from 'pg';
import { loadDatabaseUrl } from '../config';

interface SyntheticCase {
  title: string;
  description: string;
  status: 'open' | 'in progress' | 'closed';
  priority: 'low' | 'medium' | 'high';
}

const SYNTHETIC_CASES: SyntheticCase[] = [
  {
    title: 'SYNTHETIC — Reconcile demo invoice batch',
    description: 'Synthetic demo record. Investigate a fictional invoice discrepancy.',
    status: 'open',
    priority: 'high',
  },
  {
    title: 'SYNTHETIC — Update fictional workspace docs',
    description: 'Synthetic demo record. Refresh placeholder documentation pages.',
    status: 'open',
    priority: 'medium',
  },
  {
    title: 'SYNTHETIC — Review mock access request',
    description: 'Synthetic demo record. Process a pretend access review ticket.',
    status: 'in progress',
    priority: 'medium',
  },
  {
    title: 'SYNTHETIC — Triage sample bug report',
    description: 'Synthetic demo record. Reproduce a fabricated UI defect.',
    status: 'in progress',
    priority: 'high',
  },
  {
    title: 'SYNTHETIC — Archive legacy demo records',
    description: 'Synthetic demo record. Clean up made-up historical entries.',
    status: 'closed',
    priority: 'low',
  },
  {
    title: 'SYNTHETIC — Verify placeholder checksums',
    description: 'Synthetic demo record. Confirm dummy checksum values match.',
    status: 'closed',
    priority: 'low',
  },
  {
    title: 'SYNTHETIC — Rotate example API key notice',
    description: 'Synthetic demo record. Fake rotation reminder for local demo.',
    status: 'open',
    priority: 'low',
  },
  {
    title: 'SYNTHETIC — Prepare fake weekly summary',
    description: 'Synthetic demo record. Compile made-up weekly highlights.',
    status: 'in progress',
    priority: 'low',
  },
];

async function main(): Promise<void> {
  const databaseUrl = loadDatabaseUrl();
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    for (const synthetic of SYNTHETIC_CASES) {
      await pool.query(
        'INSERT INTO cases (title, description, status, priority) VALUES ($1, $2, $3, $4)',
        [synthetic.title, synthetic.description, synthetic.status, synthetic.priority],
      );
    }
    console.log(`[seed] Inserted ${SYNTHETIC_CASES.length} SYNTHETIC demo cases.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`[seed] Failed: ${message}`);
  process.exit(1);
});
