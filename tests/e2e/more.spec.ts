import { test, expect } from '@playwright/test';
import { openWithAmounts, openSingleOfficeReport, BALANCED, OFFICE } from './helpers';

test('Status Board copies the list of offices not done', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openWithAmounts(page, BALANCED);
  await page.locator('nav button:visible', { hasText: 'Status Board' }).first().click();
  await page.getByRole('button', { name: 'Copy list of offices not done' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Offices not yet complete for FY 2026');
  expect(text).toMatch(/Iloilo City Division: not yet submitted: .*Cash Flows/);
  // Not every office is done, so no lock suggestion
  await expect(page.getByRole('button', { name: 'Lock FY 2026' })).toHaveCount(0);
});

test('Single Office Report: empty earlier year, and amounts changed since last opened', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await openSingleOfficeReport(page);
  await expect(page.getByText('The FY 2025 column is empty for Iloilo City Division.')).toBeVisible();
  await expect(page.getByText(/changed since you last opened/)).toHaveCount(0);

  // A change recorded after this visit is reported next time
  await page.locator('nav button:visible', { hasText: 'Status Board' }).first().click();
  await page.evaluate((office) => {
    const log = JSON.parse(localStorage.getItem('deped_ro6_change_log_v1') || '[]');
    log.unshift({ t: new Date(Date.now() + 60_000).toISOString(), source: 'Typed an amount', lines: [['2026', office, 'cash_bank_current_acct', 1, 2]] });
    localStorage.setItem('deped_ro6_change_log_v1', JSON.stringify(log));
  }, OFFICE);
  await openSingleOfficeReport(page);
  await expect(page.getByText(/1 amount\s+of FY 2026 changed since you last opened this report/)).toBeVisible();

  await page.getByRole('button', { name: 'Encode FY 2025' }).click();
  await expect(page.getByText('Iloilo City Division · FY 2025').first()).toBeVisible();
});

test('Keyboard shortcuts: list opens with ?, Alt+3 shows Cash Flows', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await openSingleOfficeReport(page);
  await page.keyboard.press('Shift+Slash');
  const card = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(card).toContainText('Next office');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await page.keyboard.press('Alt+Digit3');
  await expect(page.getByText('CASH FLOW ACTIVITY').first()).toBeVisible();
});

test('Data Health Check lists problems with what to do', async ({ page }) => {
  await openWithAmounts(page, { ...BALANCED, cash_bank_current_acct: 900_000 });
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: 'Remind me later' }).click();
  await page.getByRole('button', { name: 'Data Health Check' }).click();
  await page.getByRole('button', { name: 'Check my data' }).click();
  await expect(page.getByText('No backup has been made on this computer.')).toBeVisible();
  await expect(page.getByText(/Iloilo City Division, FY 2026: the Balance Sheet does not balance/)).toBeVisible();
  await page.getByRole('button', { name: 'Open Balance Sheet' }).click();
  await expect(page.getByText('Department of Education').first()).toBeVisible();
});
