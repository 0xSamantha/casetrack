import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

/**
 * Browser-level tests for the built React app and the real Express routes,
 * backed by an isolated in-memory repository. All fixtures are fictional and
 * marked SYNTHETIC; no PostgreSQL database is touched.
 */
const API_BASE = process.env.E2E_API_URL ?? 'http://127.0.0.1:3100';
const DEFAULT_PAGE_RANGE = 'Showing 1–10 of 27';

function titleFor(number: number): string {
  return `SYNTHETIC — Case ${String(number).padStart(2, '0')}`;
}

function caseButton(page: Page, number: number) {
  return page.getByRole('button', { name: `Open case: ${titleFor(number)}` });
}

function caseButtonByTitle(page: Page, title: string) {
  return page.getByRole('button', { name: `Open case: ${title}` });
}

async function resetFixtures(request: APIRequestContext): Promise<void> {
  const response = await request.post(`${API_BASE}/__test__/reset`);
  expect(response.ok()).toBeTruthy();
}

test.beforeEach(async ({ request }) => {
  await resetFixtures(request);
});

test('renders the first page and navigates forward and back', async ({ page }) => {
  await page.goto('/');

  await expect(caseButton(page, 27)).toBeVisible();
  await expect(caseButton(page, 18)).toBeVisible();
  await expect(caseButton(page, 17)).toHaveCount(0);
  await expect(page.getByText(DEFAULT_PAGE_RANGE, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Next page' })).toBeEnabled();

  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Showing 11–20 of 27', { exact: true })).toBeVisible();
  await expect(caseButton(page, 17)).toBeVisible();
  await expect(caseButton(page, 8)).toBeVisible();
  await expect(caseButton(page, 27)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeEnabled();

  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(page.getByText(DEFAULT_PAGE_RANGE, { exact: true })).toBeVisible();
  await expect(caseButton(page, 27)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
});

test('supports keyboard pagination and disables Next on the last page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(DEFAULT_PAGE_RANGE, { exact: true })).toBeVisible();

  const next = page.getByRole('button', { name: 'Next page' });
  await next.focus();
  await expect(next).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Showing 11–20 of 27', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Next page' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Showing 21–27 of 27', { exact: true })).toBeVisible();
  await expect(caseButton(page, 1)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();

  const previous = page.getByRole('button', { name: 'Previous page' });
  await previous.focus();
  await expect(previous).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Showing 11–20 of 27', { exact: true })).toBeVisible();
});

test('resets to the first page when the status filter changes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Showing 11–20 of 27', { exact: true })).toBeVisible();

  await page.getByLabel('Filter by status').selectOption('open');

  await expect(page.getByText('Showing 1–10 of 12', { exact: true })).toBeVisible();
  await expect(caseButton(page, 12)).toBeVisible();
  await expect(caseButton(page, 3)).toBeVisible();
  await expect(caseButton(page, 13)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();

  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Showing 11–12 of 12', { exact: true })).toBeVisible();
  await expect(caseButton(page, 2)).toBeVisible();
  await expect(caseButton(page, 1)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
});

test('shows the empty state for an empty dataset', async ({ page }) => {
  await page.route(/\/api\/cases(\?|$)/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        cases: [],
        pagination: { limit: 10, offset: 0, total: 0, hasMore: false },
      }),
    });
  });

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'No cases yet' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous page' })).toHaveCount(0);
});

test('shows the no-match state and clears the filter', async ({ page }) => {
  await page.route(/\/api\/cases(\?|$)/, async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('status') === 'closed') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          cases: [],
          pagination: { limit: 10, offset: 0, total: 0, hasMore: false },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto('/');
  await expect(caseButton(page, 27)).toBeVisible();

  await page.getByLabel('Filter by status').selectOption('closed');
  await expect(page.getByRole('heading', { name: 'No matching cases' })).toBeVisible();

  await page.getByRole('button', { name: 'Clear filter' }).click();
  await expect(page.getByText(DEFAULT_PAGE_RANGE, { exact: true })).toBeVisible();
});

test('creates a synthetic case that appears after refresh', async ({ page }) => {
  const createdTitle = 'SYNTHETIC — Browser created case';

  await page.goto('/');
  await expect(caseButton(page, 27)).toBeVisible();

  await page.getByLabel(/^Title/).fill(createdTitle);
  await page
    .getByLabel('Description')
    .fill('Synthetic browser-test record created through the UI.');
  await page.getByLabel('Priority').selectOption('high');
  await page.getByRole('button', { name: 'Create case' }).click();

  await expect(page.getByText(`Case created: ${createdTitle}`)).toBeVisible();
  await expect(page.getByText('Showing 1–10 of 28', { exact: true })).toBeVisible();
  await expect(caseButtonByTitle(page, createdTitle)).toBeVisible();
  await expect(caseButton(page, 19)).toBeVisible();
  await expect(caseButton(page, 18)).toHaveCount(0);

  await page.reload();
  await expect(caseButtonByTitle(page, createdTitle)).toBeVisible();
  await expect(page.getByText('Showing 1–10 of 28', { exact: true })).toBeVisible();
});

test('opens, edits, and saves a case', async ({ page }) => {
  const editedTitle = 'SYNTHETIC — Edited case 27';

  await page.goto('/');
  await caseButton(page, 27).click();
  await expect(page.getByRole('heading', { name: 'Case details' })).toBeVisible();

  await page.getByLabel(/^Title/).fill(editedTitle);
  await page.getByLabel('Description').fill('Synthetic browser-test record edited through the UI.');
  await page.getByLabel('Priority').selectOption('low');
  await page.getByLabel('Status').selectOption('in progress');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByText('Case updated.')).toBeVisible();
  await expect(page.getByLabel(/^Title/)).toHaveValue(editedTitle);
  await expect(page.getByLabel('Priority')).toHaveValue('low');
  await expect(page.getByLabel('Status')).toHaveValue('in progress');

  await page.getByRole('button', { name: '← Back to cases' }).click();
  await expect(caseButtonByTitle(page, editedTitle)).toBeVisible();
});

test('shows a loading state while the list request is pending', async ({ page }) => {
  await page.route(/\/api\/cases(\?|$)/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });

  await page.goto('/');

  await expect(page.getByText('Loading cases…')).toBeVisible();
  await expect(page.getByText(DEFAULT_PAGE_RANGE, { exact: true })).toBeVisible();
});

test('shows an API error and recovers on retry', async ({ page }) => {
  let failuresRemaining = 1;
  await page.route(/\/api\/cases(\?|$)/, async (route) => {
    if (failuresRemaining > 0) {
      failuresRemaining -= 1;
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'An unexpected error occurred',
            details: [],
          },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('An unexpected error occurred');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(DEFAULT_PAGE_RANGE, { exact: true })).toBeVisible();
});
