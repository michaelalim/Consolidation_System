import { test, expect } from '@playwright/test';
import { BALANCED, OFFICE, YEAR, openWithAmounts } from './helpers';

async function openTypeAmounts(page: import('@playwright/test').Page) {
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.getByRole('button', { name: /^Type amounts Type or fix/ }).click();
  return page.getByRole('dialog', { name: /Type amounts for/ });
}

test('Typing an amount shows it with commas and in words, and warns when it is 10 times last year', async ({ page }) => {
  await openWithAmounts(page, BALANCED, { accounts_receivable: 40_000 });
  const dialog = await openTypeAmounts(page);
  const box = dialog.getByLabel('Amount for Accounts Receivable', { exact: true });
  await box.fill('7555845.23');
  const readout = page.locator('[data-amount-readout]');
  await expect(readout).toContainText('7,555,845.23');
  await expect(readout).toContainText('Seven million five hundred fifty-five thousand eight hundred forty-five and 23/100');
  await expect(readout.locator('[data-unusual-amount]')).toContainText('About 189 times FY 2025');

  // Saving asks first; "Go back and check" keeps the window open
  await dialog.getByRole('button', { name: /Save 1 change/ }).click();
  const ask = page.getByRole('alertdialog', { name: 'Please check this amount' });
  await expect(ask).toContainText('Accounts Receivable');
  await ask.getByRole('button', { name: 'Go back and check' }).click();
  await expect(dialog).toBeVisible();

  // Esc with a typed amount asks before closing
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog', { name: 'Close without saving?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep typing' }).click();

  await dialog.getByRole('button', { name: /Save 1 change/ }).click();
  await page.getByRole('button', { name: 'Save anyway' }).click();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}')))
    .toMatchObject({ [YEAR]: { [OFFICE]: { accounts_receivable: 7_555_845.23 } } });
});

test('Uploading the same Excel file again asks first', async ({ page }) => {
  await openWithAmounts(page, {});
  await page.evaluate(() =>
    localStorage.setItem(
      'deped_ro6_uploaded_files_v1',
      JSON.stringify([
        {
          hash: '9dc1c2d7a440bae42fa1e69c80b197c84b74f944fae35710b45c859d9efed65e',
          fileName: 'combined-depreciation.xlsx',
          officeName: 'Iloilo City Division',
          savedAt: '2026-12-01T09:00:00.000Z',
        },
      ])
    )
  );
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.locator('input[type=file]').first().setInputFiles('tests/e2e/fixtures/combined-depreciation.xlsx');
  const ask = page.getByRole('alertdialog', { name: 'This file was uploaded before' });
  await expect(ask).toContainText('Iloilo City Division');
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'OK, continue' })).toHaveCount(0);

  await page.locator('input[type=file]').first().setInputFiles('tests/e2e/fixtures/combined-depreciation.xlsx');
  await page.getByRole('button', { name: 'Review it again' }).click();
  await expect(page.getByRole('button', { name: 'OK, continue' })).toBeVisible();
});

test('Encode page lists recently opened offices and years', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await page.evaluate(() =>
    localStorage.setItem(
      'deped_ro6_recently_opened_v1',
      JSON.stringify([{ officeId: 'iloilo-city-div', year: '2025', statement: 'performance' }])
    )
  );
  await page.reload();
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  const recent = page.getByRole('navigation', { name: 'Recently opened' });
  const chip = recent.getByRole('button', { name: /FY 2025/ });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('deped_ro6_selected_year_v1')))
    .toBe('2025');
  // The office/year just left is now offered to go back to
  await expect(recent.getByRole('button', { name: /FY 2026/ })).toBeVisible();
});

test('Desktop close prompt knows when amounts changed since the last backup file', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await page.evaluate(() =>
    localStorage.setItem(
      'deped_ro6_change_log_v1',
      JSON.stringify([{ t: new Date().toISOString(), source: 'Typed', lines: [['2026', 'x', 'y', null, 1]] }])
    )
  );
  const before = await page.evaluate(() => JSON.parse((window as any).__depedClosePrompt()));
  expect(before).toMatchObject({ ask: true, changes: 1, lastFileBackup: null });
  await page.evaluate(() => (window as any).__depedFileBackupSaved(new Date(Date.now() + 1000).toISOString()));
  const after = await page.evaluate(() => JSON.parse((window as any).__depedClosePrompt()));
  expect(after.ask).toBe(false);
});

test('Offices follow the official order, even when an older saved list had another order', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('deped_ro6_tour_done_v1', '1'));
  await page.goto('/');
  await page.evaluate(() => {
    const old = ['ro-vi', 'iloilo-div', 'iloilo-city-div', 'passi-city-div', 'guimaras-div', 'antique-div', 'aklan-div', 'capiz-div', 'roxas-div'];
    localStorage.setItem(
      'deped_ro6_divisions_v1',
      JSON.stringify([
        ...old.map((id) => ({ id, name: id, isDefault: true })),
        { id: 'added-office', name: 'Added Office', isDefault: false },
      ])
    );
  });
  await page.reload();
  await page.waitForLoadState('networkidle');
  const order = await page.evaluate(() => {
    // The app saves the list again in its new order
    return JSON.parse(localStorage.getItem('deped_ro6_divisions_v1') || '[]').map((d: { id: string }) => d.id);
  });
  expect(order).toEqual([
    'ro-vi',
    'iloilo-div',
    'iloilo-city-div',
    'passi-city-div',
    'aklan-div',
    'antique-div',
    'capiz-div',
    'roxas-div',
    'guimaras-div',
    'added-office',
  ]);
});

test('A new install starts with the official data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('deped_ro6_tour_done_v1', '1'));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const counts = await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}');
    return Object.fromEntries(Object.entries(store).map(([y, offices]) => [y, Object.keys(offices as object).length]));
  });
  expect(counts).toMatchObject({ '2024': 9, '2025': 9 });
  // The change history of the computer it came from is not brought along
  expect(await page.evaluate(() => localStorage.getItem('deped_ro6_change_log_v1'))).toBeNull();
});

test('FY 2024 and FY 2025 come locked, also on a computer that already had data, and can be unlocked', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('deped_ro6_tour_done_v1', '1'));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const locked = () => page.evaluate(() => JSON.parse(localStorage.getItem('deped_ro6_locked_years_v1') || '[]'));
  expect(await locked()).toEqual(['2024', '2025']);

  // A computer that already had data before this version: locked once on the next start
  await page.evaluate(() => {
    localStorage.removeItem('deped_ro6_locked_years_v1');
    localStorage.removeItem('deped_ro6_official_locks_applied_v1');
  });
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(await locked()).toEqual(['2024', '2025']);

  // Unlocking stays unlocked after the next start
  await page.evaluate(() => localStorage.setItem('deped_ro6_locked_years_v1', '["2024"]'));
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(await locked()).toEqual(['2024']);
});
