import { test, expect } from '@playwright/test';
import { BALANCED, openSingleOfficeReport, openWithAmounts } from './helpers';

test('The Saved badge says a backup is due, and backing up saves a file', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  const due = page.locator('[data-save-status="backup-due"]');
  await expect(due).toContainText('Backup due');
  await expect(due).toHaveAttribute('title', /Last backup: never/);
  await expect(page.getByText('Time to back up your data')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await due.click();
  expect((await download).suggestedFilename()).toMatch(/^deped-backup-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.locator('[data-save-status="ok"]')).toContainText('backed up today');
});

test('Saving typed amounts can be undone', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.getByRole('button', { name: /Type or fix/ }).first().click();
  const search = page.locator('[role=dialog] input[type=search], [role=dialog] input[placeholder]').first();
  await search.fill('Petty Cash');
  const input = page.locator('[role=dialog] input[inputmode=decimal]').first();
  await input.fill('12345');
  await input.press('Tab');
  await page.getByRole('button', { name: /Save \d+ change/ }).click();

  await expect(page.getByText(/amount(s)? changed\./)).toBeVisible();
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}')['2026']?.['iloilo-city-div']?.petty_cash_fund);
  await expect.poll(saved).toBe(12345);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(saved).toBeUndefined();
  await expect(page.getByText(/^Undone:/)).toBeVisible();
});

test('Correcting an amount on the report needs a warning and a confirmation', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await openSingleOfficeReport(page);
  const paper = page.locator('.fs-paper');
  // Amounts are not clickable until correction mode is turned on
  await expect(paper.getByRole('button', { name: '1,000,000.00' })).toHaveCount(0);

  await page.getByRole('button', { name: /Correct an amount/ }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(paper.getByRole('button', { name: '1,000,000.00' })).toHaveCount(0);

  await page.getByRole('button', { name: /Correct an amount/ }).click();
  await page.getByRole('button', { name: 'Turn on correction mode' }).click();
  await expect(page.getByText(/Correction mode is on/)).toBeVisible();
  await paper.getByRole('button', { name: '1,000,000.00' }).first().click();
  await page.getByLabel('Correct amount').fill('1,000,500');
  await page.getByRole('button', { name: 'Review' }).click();
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}')['2026']?.['iloilo-city-div']?.cash_bank_current_acct);
  expect(await saved()).toBe(1_000_000); // nothing saved before the confirmation
  await page.getByRole('button', { name: 'Save correction' }).click();
  await expect.poll(saved).toBe(1_000_500);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(saved).toBe(1_000_000);
});
