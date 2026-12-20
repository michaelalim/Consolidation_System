import { test, expect } from '@playwright/test';
import { openWithAmounts, openSingleOfficeReport, OFFICE, YEAR } from './helpers';

/** An office that sent one combined depreciation amount instead of one per kind of property. */
const COMBINED = {
  cash_bank_current_acct: 1_000_000,
  ppe_buildings: 500_000,
  ppe_school_buildings: 300_000,
  acc_dep_aggregated_ppe: 200_000,
  payables_accounts_payable: 400_000,
  accumulated_surplus_deficit: 1_200_000,
};

test('Combined depreciation can be broken down into PPE accounts', async ({ page }) => {
  await openWithAmounts(page, COMBINED);
  await openSingleOfficeReport(page);
  await expect(page.getByText('Notice: Temporary combined depreciation').first()).toBeVisible();

  await page.getByRole('button', { name: `Break down into PPE accounts (FY ${YEAR})` }).click();
  const dialog = page.getByRole('dialog', { name: 'Break down the combined depreciation' });
  await expect(dialog).toBeVisible();
  const save = dialog.getByRole('button', { name: 'Save breakdown' });
  await expect(save).toBeDisabled();

  await dialog.getByLabel('Buildings', { exact: true }).fill('150,000');
  await dialog.getByRole('button', { name: 'Put the rest here' }).nth(1).click();
  await expect(dialog.getByLabel('School Buildings', { exact: true })).toHaveValue('50,000.00');
  await save.click();

  await expect(page.getByText('Notice: Temporary combined depreciation')).toHaveCount(0);
  const saved = await page.evaluate(
    ([office, year]) => JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}')[year][office],
    [OFFICE, YEAR] as const
  );
  expect(saved.acc_dep_aggregated_ppe).toBe(0);
  expect(saved.acc_dep_buildings).toBe(150_000);
  expect(saved.acc_dep_school_buildings).toBe(50_000);
});

test('A missing account can be added while breaking down', async ({ page }) => {
  await openWithAmounts(page, COMBINED);
  await openSingleOfficeReport(page);
  await page.getByRole('button', { name: `Break down into PPE accounts (FY ${YEAR})` }).click();
  const dialog = page.getByRole('dialog', { name: 'Break down the combined depreciation' });

  await dialog.getByRole('button', { name: 'Add an account not in the list' }).click();
  await dialog.getByLabel('Belongs to property account').selectOption({ label: 'Buildings' });
  await expect(dialog.getByLabel('Account name')).toHaveValue('Buildings');
  await dialog.getByLabel('Account name').fill('Solar Panels');
  await dialog.getByRole('button', { name: 'Add to this breakdown' }).click();

  await dialog.getByLabel('Buildings', { exact: true }).fill('120,000');
  await dialog.getByLabel('Solar Panels', { exact: true }).fill('80,000');
  await dialog.getByRole('button', { name: 'Save breakdown' }).click();

  await expect(page.getByText('Notice: Temporary combined depreciation')).toHaveCount(0);
  // The new line sits under Buildings, before School Buildings
  const names = await page.locator('.fs-paper .fs-name').allTextContents();
  const at = (n: string) => names.findIndex((t) => t.startsWith(n));
  expect(at('Accumulated Depreciation-Solar Panels')).toBeGreaterThan(at('Accumulated Depreciation-Buildings'));
  expect(at('Accumulated Depreciation-Solar Panels')).toBeLessThan(at('School Buildings'));
  const saved = await page.evaluate(
    ([office, year]) => JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}')[year][office],
    [OFFICE, YEAR] as const
  );
  const solarId = Object.keys(saved).find((k) => k.startsWith('accumulated_depreciation_solar_panels'));
  expect(solarId && saved[solarId]).toBe(80_000);
  expect(saved.acc_dep_aggregated_ppe).toBe(0);
});

test('Combined depreciation can be broken down in the upload review, before saving', async ({ page }) => {
  await openWithAmounts(page, {});
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.locator('input[type=file]').first().setInputFiles('tests/e2e/fixtures/combined-depreciation.xlsx');
  const ok = page.getByRole('button', { name: 'OK, continue' });
  await ok.click();

  await page.getByRole('button', { name: 'Break down FY 2026' }).click();
  const dialog = page.getByRole('dialog', { name: 'Break down the combined depreciation' });
  await dialog.getByLabel('Buildings', { exact: true }).fill('150,000');
  await dialog.getByLabel('School Buildings', { exact: true }).fill('50,000');
  await dialog.getByRole('button', { name: 'Save breakdown' }).click();

  // FY 2025 still has its combined amount; break it down too
  await expect(page.getByRole('button', { name: 'Break down FY 2026' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Break down FY 2025' }).click();
  await dialog.getByLabel('Buildings', { exact: true }).fill('100,000');
  await dialog.getByRole('button', { name: 'Put the rest here' }).nth(1).click();
  await dialog.getByRole('button', { name: 'Save breakdown' }).click();
  await expect(page.getByText('Depreciation is one total in this file.')).toHaveCount(0);

  await page.getByRole('button', { name: 'Save FY 2026 & FY 2025' }).click();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}')))
    .toMatchObject({
      '2026': { [OFFICE]: { acc_dep_buildings: 150_000, acc_dep_school_buildings: 50_000 } },
      '2025': { [OFFICE]: { acc_dep_buildings: 100_000, acc_dep_school_buildings: 50_000 } },
    });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}'));
  expect(saved['2026'][OFFICE].acc_dep_aggregated_ppe ?? 0).toBe(0);
  expect(saved['2025'][OFFICE].acc_dep_aggregated_ppe ?? 0).toBe(0);
});

test('A line can be left out from the upload review statement', async ({ page }) => {
  await openWithAmounts(page, {});
  await page.locator('nav button:visible', { hasText: 'Encode & Upload Data' }).first().click();
  await page.locator('input[type=file]').first().setInputFiles('tests/e2e/fixtures/combined-depreciation.xlsx');
  await page.getByRole('button', { name: 'OK, continue' }).click();

  await page.locator('[data-statement-account="acc_dep_aggregated_ppe"]').click();
  await page.getByRole('button', { name: 'Leave this line out of the upload' }).click();
  await expect(page.locator('[data-statement-account="acc_dep_aggregated_ppe"]')).toHaveCount(0);
  await expect(page.getByText('Notice: Temporary combined depreciation')).toHaveCount(0);
});
