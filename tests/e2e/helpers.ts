import { expect, type Page } from '@playwright/test';

/** A small office whose Balance Sheet balances: assets 1,045,000 = 400,000 + 645,000. */
export const BALANCED = {
  cash_bank_current_acct: 1_000_000,
  accounts_receivable: 50_000,
  allowance_impairment_ar: 5_000,
  payables_accounts_payable: 400_000,
  accumulated_surplus_deficit: 645_000,
};

export const OFFICE = 'iloilo-city-div';
export const YEAR = '2026';

/** Opens the app with these amounts saved for one office (current and prior year). */
export async function openWithAmounts(page: Page, current: Record<string, number>, prior?: Record<string, number>) {
  await page.addInitScript(() => localStorage.setItem('deped_ro6_tour_done_v1', '1'));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(
    ([cur, pr, office, year]) => {
      const store: Record<string, Record<string, Record<string, number>>> = {
        [year as string]: { [office as string]: cur as Record<string, number> },
      };
      if (pr) store[String(Number(year) - 1)] = { [office as string]: pr as Record<string, number> };
      localStorage.setItem('deped_ro6_fs_data_v1', JSON.stringify(store));
      localStorage.setItem('deped_ro6_selected_division_v1', office as string);
      localStorage.setItem('deped_ro6_selected_year_v1', year as string);
      // The official data locks FY 2024 and FY 2025; most tests type into them
      localStorage.removeItem('deped_ro6_locked_years_v1');
    },
    [current, prior ?? null, OFFICE, YEAR] as const
  );
  await page.reload();
  await page.waitForLoadState('networkidle');
}

export async function openSingleOfficeReport(page: Page) {
  await page.locator('nav button:visible', { hasText: 'Single Office Report' }).first().click();
  await expect(page.getByText('Department of Education').first()).toBeVisible();
}
