import { test, expect } from '@playwright/test';
import { openWithAmounts, openSingleOfficeReport, BALANCED } from './helpers';

test('A note can be added to an account of one office, and is not printed', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await openSingleOfficeReport(page);

  const row = page.locator('.fs-paper tr', { hasText: 'Accounts Receivable' }).first();
  await row.hover();
  await row.getByRole('button', { name: 'Add a note to Accounts Receivable' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a note' });
  await dialog.getByLabel('Note').fill('Confirmed with the accountant.');
  await dialog.getByRole('button', { name: 'Save note' }).click();

  const note = page.locator('[data-line-note="accounts_receivable"]');
  await expect(note).toContainText('Confirmed with the accountant.');
  await page.emulateMedia({ media: 'print' });
  await expect(note).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  // The consolidated report keeps its own notes
  await page.locator('nav button:visible', { hasText: 'Region VI Consolidated' }).first().click();
  await expect(page.getByText('Department of Education').first()).toBeVisible();
  await expect(page.locator('[data-line-note="accounts_receivable"]')).toHaveCount(0);
  const consRow = page.locator('.fs-paper tr', { hasText: 'Accounts Receivable' }).first();
  await consRow.hover();
  await consRow.getByRole('button', { name: 'Add a note to Accounts Receivable' }).click();
  await page.getByRole('dialog').getByLabel('Note').fill('Check the Iloilo City figure.');
  await page.getByRole('dialog').getByRole('button', { name: 'Save note' }).click();
  await expect(page.locator('[data-line-note="accounts_receivable"]')).toContainText('Check the Iloilo City figure.');

  // Back on the office report: its own note, which can be deleted
  await openSingleOfficeReport(page);
  await expect(note).toContainText('Confirmed with the accountant.');
  await page.getByRole('button', { name: 'Edit the note on Accounts Receivable' }).first().click();
  await page.getByRole('dialog', { name: 'Edit note' }).getByRole('button', { name: 'Delete note' }).click();
  await expect(note).toHaveCount(0);
});

test('A note added while reviewing an upload shows on the office report after saving', async ({ page }) => {
  await openWithAmounts(page, {});
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.locator('input[type=file]').first().setInputFiles('tests/e2e/fixtures/combined-depreciation.xlsx');
  await page.getByRole('button', { name: 'OK, continue' }).click();

  const row = page.locator('tr', { has: page.locator('[data-statement-account="ppe_buildings"]') }).first();
  await row.hover();
  await row.getByRole('button', { name: 'Add a note to Buildings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a note' });
  await expect(dialog).toContainText('FY 2026');
  await dialog.getByLabel('Note').fill('New wing finished in March.');
  await dialog.getByRole('button', { name: 'Save note' }).click();
  await expect(page.locator('[data-line-note="ppe_buildings"]')).toContainText('New wing finished in March.');

  await page.getByRole('button', { name: 'Save FY 2026 & FY 2025' }).click();
  await openSingleOfficeReport(page);
  await expect(page.locator('.fs-paper [data-line-note="ppe_buildings"]')).toContainText('New wing finished in March.');
});
