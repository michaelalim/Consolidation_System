import { test, expect } from '@playwright/test';
import { openWithAmounts } from './helpers';

test('Net Assets/Equity lines can be changed in the upload review', async ({ page }) => {
  await openWithAmounts(page, {});
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.locator('input[type=file]').first().setInputFiles('tests/e2e/fixtures/net-assets.xlsx');
  const ok = page.getByRole('button', { name: 'OK, continue' });
  if (await ok.isVisible().catch(() => false)) await ok.click();

  const dec31 = page.locator('tr', { hasText: 'Balance at December 31' }).first();
  await expect(dec31).toContainText('(329,895,728.36)');
  const others = page.locator('tr', { hasText: /^Others/ }).filter({ has: page.locator('button') }).first();
  await others.getByRole('button', { name: '(942,108.35)' }).click();
  const box = page.getByLabel('New amount for Others');
  await box.fill('-900000');
  await box.press('Enter');
  await expect(others.getByRole('button', { name: '(900,000.00)' })).toBeVisible();
  // The totals follow the change
  await expect(dec31).toContainText('(329,853,620.01)');

  // A line with no amount in the file can be filled in too
  const errors = page.locator('tr', { hasText: 'Prior period errors' }).first();
  await errors.getByRole('button').first().click();
  await page.getByLabel('New amount for Prior period errors').fill('1000');
  await page.getByLabel('New amount for Prior period errors').press('Enter');
  await expect(errors).toContainText('1,000.00');
});

test('Typing over an amount from the file keeps what is typed, key by key', async ({ page }) => {
  await openWithAmounts(page, {});
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.locator('input[type=file]').first().setInputFiles('tests/e2e/fixtures/net-assets.xlsx');
  const ok = page.getByRole('button', { name: 'OK, continue' });
  if (await ok.isVisible().catch(() => false)) await ok.click();
  await page.getByRole('button', { name: /Show the rows of my file/ }).click();

  const box = page.getByLabel('FY 2026 amount for Changes in Accounting Policy');
  await box.click();
  await box.press('ControlOrMeta+a');
  await box.pressSequentially('-134491895.51', { delay: 20 });
  await expect(box).toHaveValue('-134491895.51');
  await box.press('Enter');
  await expect(box).toHaveValue('(134,491,895.51)');
  await expect(page.getByText('Excel: (134,053,686.19)')).toBeVisible();
});
