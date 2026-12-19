import { test, expect } from '@playwright/test';
import { BALANCED, openWithAmounts } from './helpers';

test('Reminds to back up, and Back up now saves a file', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await expect(page.getByText('Time to back up your data')).toBeVisible();
  await expect(page.getByText(/Last backup:\s*never/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Back up now' }).click();
  expect((await download).suggestedFilename()).toMatch(/^deped-backup-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.getByText('Time to back up your data')).toHaveCount(0);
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
