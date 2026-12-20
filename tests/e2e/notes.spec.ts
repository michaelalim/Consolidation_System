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

  // Only a tag shows; the text appears when the tag is clicked, without moving the rows
  const note = page.locator('[data-line-note="accounts_receivable"]');
  const tag = page.getByRole('button', { name: 'Show the note on Accounts Receivable' });
  await expect(note).toHaveCount(0);
  const before = await row.boundingBox();
  await tag.click();
  await expect(note).toContainText('Confirmed with the accountant.');
  expect((await row.boundingBox())!.height).toBe(before!.height);
  await page.emulateMedia({ media: 'print' });
  await expect(note).toBeHidden();
  await expect(tag).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.keyboard.press('Escape');
  await expect(note).toHaveCount(0);

  // The consolidated report keeps its own notes
  await page.locator('nav button:visible', { hasText: 'Region VI Consolidated' }).first().click();
  await expect(page.getByText('Department of Education').first()).toBeVisible();
  await expect(page.locator('[data-line-note="accounts_receivable"]')).toHaveCount(0);
  const consRow = page.locator('.fs-paper tr', { hasText: 'Accounts Receivable' }).first();
  // …and shows that an office has a note on this account
  const officeTag = consRow.getByRole('button', { name: 'Show the office notes on Accounts Receivable' });
  await expect(officeTag).toHaveText('1 office note');
  await officeTag.hover();
  const officeNotes = page.locator('[data-office-notes="accounts_receivable"]');
  await expect(officeNotes).toContainText('Iloilo City Division');
  await expect(officeNotes).toContainText('Confirmed with the accountant.');
  await page.emulateMedia({ media: 'print' });
  await expect(officeTag).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.mouse.move(0, 0);
  await expect(officeNotes).toHaveCount(0);
  await consRow.hover();
  await consRow.getByRole('button', { name: 'Add a note to Accounts Receivable' }).click();
  await page.getByRole('dialog').getByLabel('Note').fill('Check the Iloilo City figure.');
  await page.getByRole('dialog').getByRole('button', { name: 'Save note' }).click();
  await page.getByRole('button', { name: 'Show the note on Accounts Receivable' }).hover();
  await expect(page.locator('[data-line-note="accounts_receivable"]')).toContainText('Check the Iloilo City figure.');
  // Both show side by side; "Open report" goes to the office's report
  await expect(officeTag).toBeVisible();
  await page.mouse.move(0, 0);
  await officeTag.click();
  await page.locator('[data-office-notes="accounts_receivable"]').getByRole('button', { name: 'Open report' }).click();
  await expect(page.getByRole('button', { name: 'Show the note on Accounts Receivable' })).toBeVisible();

  // Back on the office report: its own note, which can be deleted
  await tag.click();
  await expect(note).toContainText('Confirmed with the accountant.');
  await page.getByRole('button', { name: 'Edit the note on Accounts Receivable' }).click();
  await page.getByRole('dialog', { name: 'Edit note' }).getByRole('button', { name: 'Delete note' }).click();
  await expect(tag).toHaveCount(0);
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
  await page.getByRole('button', { name: 'Show the note on Buildings' }).click();
  await expect(page.locator('[data-line-note="ppe_buildings"]')).toContainText('New wing finished in March.');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Save FY 2026 & FY 2025' }).click();
  await openSingleOfficeReport(page);
  await page.locator('.fs-paper').getByRole('button', { name: 'Show the note on Buildings' }).click();
  await expect(page.locator('.fs-paper [data-line-note="ppe_buildings"]')).toContainText('New wing finished in March.');
});

test('The Notes page lists every note and opens its report', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await openSingleOfficeReport(page);
  const row = page.locator('.fs-paper tr', { hasText: 'Accounts Receivable' }).first();
  await row.hover();
  await expect(row).toHaveAttribute('data-block-hover', /.+/);
  await row.getByRole('button', { name: 'Add a note to Accounts Receivable' }).click();
  await page.getByRole('dialog').getByLabel('Note').fill('Ask for the aging schedule.');
  await page.getByRole('dialog').getByRole('button', { name: 'Save note' }).click();

  await page.locator('nav button:visible', { hasText: 'Notes' }).first().click();
  const listed = page.locator('table tr', { hasText: 'Ask for the aging schedule.' });
  await expect(listed).toContainText('Accounts Receivable');
  await expect(listed).toContainText('Iloilo City Division');
  await listed.getByRole('button', { name: 'Open report' }).click();
  await page.getByRole('button', { name: 'Show the note on Accounts Receivable' }).click();
  await expect(page.locator('.fs-paper [data-line-note="accounts_receivable"]')).toContainText('Ask for the aging schedule.');
});
