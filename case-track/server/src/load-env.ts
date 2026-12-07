import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { config as loadDotenv } from 'dotenv';

/**
 * Loads environment variables from the first .env file found:
 *   1. <case-track>/.env  - documented location (README: cp .env.example .env);
 *      resolves correctly from both src/ (tsx) and dist/ (compiled).
 *   2. <server>/.env
 *   3. ./.env (current working directory)
 *
 * Values already present in process.env are never overridden, so CI and
 * explicitly-exported variables always win.
 */
const candidates = [
  join(__dirname, '..', '..', '.env'),
  join(__dirname, '..', '.env'),
  join(process.cwd(), '.env'),
];

const found = candidates.find((candidate) => existsSync(candidate));
if (found) {
  loadDotenv({ path: found });
}
