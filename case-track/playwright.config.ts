import { defineConfig, devices } from '@playwright/test';

const E2E_PORT = 3100;
const E2E_URL = `http://127.0.0.1:${E2E_PORT}`;

/**
 * Browser tests run against a controlled in-memory fixture server that serves
 * the built client. No PostgreSQL connection is used, so a developer's normal
 * local database is never read, truncated, or reset by this test runner.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: E2E_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm run build --workspace client && npm run e2e:server --workspace server',
      url: `${E2E_URL}/__test__/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        // Force a production client build so React StrictMode does not
        // double-invoke effects, which would make request-counting flaky.
        NODE_ENV: 'production',
        PORT: String(E2E_PORT),
        E2E_API_PORT: String(E2E_PORT),
      },
    },
  ],
});
