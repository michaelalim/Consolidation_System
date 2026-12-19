import { test, expect } from '@playwright/test';
import * as XLSX from 'xlsx';
import { readFileSync } from 'node:fs';
import { BALANCED, openSingleOfficeReport, openWithAmounts } from './helpers';

test('Balance Sheet totals add up', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await openSingleOfficeReport(page);
  const paper = page.locator('.fs-paper').first();
  await expect(paper).toContainText('1,045,000.00'); // Total Assets
  await expect(paper).toContainText('400,000.00'); // Total Liabilities
  await expect(paper).toContainText('645,000.00'); // Net Assets/Equity
  await expect(page.getByText('Out of Balance')).toHaveCount(0);
});

test('Excel export: 8 sheets, and every formula gives the app\'s own figure', async ({ page }, testInfo) => {
  await openWithAmounts(page, BALANCED, { cash_bank_current_acct: 800_000, accumulated_surplus_deficit: 800_000 });
  await openSingleOfficeReport(page);
  await page.getByRole('button', { name: /Export Excel/ }).first().click();
  const download = page.waitForEvent('download');
  await page.locator('[role=menuitem]:visible').nth(1).click();
  const file = testInfo.outputPath('all.xlsx');
  await (await download).saveAs(file);

  const wb = XLSX.read(readFileSync(file), { cellFormula: true });
  expect(wb.SheetNames).toEqual([
    'SFPosition-detailed',
    'SFPosition-condensed',
    'SFPerformance-detailed',
    'SFPerformance-condensed',
    'SCF-detailed',
    'SCF-condensed',
    'SCNAE',
    'SCBAA',
  ]);

  let formulas = 0;
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    for (const [addr, cell] of Object.entries(ws)) {
      if (addr.startsWith('!') || !(cell as XLSX.CellObject).f) continue;
      formulas += 1;
      const f = (cell as XLSX.CellObject).f as string;
      let sum = 0;
      for (const m of f.matchAll(/([+-]?)(?:'([^']+)'!)?([A-Z]+\d+)/g)) {
        const src = m[2] ? wb.Sheets[m[2]] : ws;
        const v = Number((src[m[3]] as XLSX.CellObject | undefined)?.v ?? 0);
        sum += m[1] === '-' ? -v : v;
      }
      expect(sum, `${name}!${addr} = ${f}`).toBeCloseTo(Number((cell as XLSX.CellObject).v ?? 0), 2);
    }
  }
  expect(formulas).toBeGreaterThan(20);
  // The condensed Balance Sheet points at the detailed one
  const condensed = wb.Sheets['SFPosition-condensed'];
  expect(Object.values(condensed).some((c) => String((c as XLSX.CellObject).f || '').includes("'SFPosition-detailed'!"))).toBe(true);
});

test('Print all statements lays out 8 pages, condensed after detailed', async ({ page }) => {
  await openWithAmounts(page, BALANCED);
  await openSingleOfficeReport(page);
  await page.evaluate(() => {
    window.print = () => {
      (window as unknown as { __pages: string[] }).__pages = [...document.querySelectorAll('.print-all-page')].map(
        (el) => ((el as HTMLElement).innerText.match(/(Detailed |Condensed )?Statement of [A-Za-z /]+/) || [''])[0].trim()
      );
    };
  });
  await page.getByRole('button', { name: 'Print', exact: true }).first().click();
  await page.getByRole('menuitem', { name: /Print all statements/ }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __pages?: string[] }).__pages?.length ?? 0)).toBe(8);
  const pages = await page.evaluate(() => (window as unknown as { __pages: string[] }).__pages);
  expect(pages.slice(0, 6)).toEqual([
    'Detailed Statement of Financial Position',
    'Condensed Statement of Financial Position',
    'Detailed Statement of Financial Performance',
    'Condensed Statement of Financial Performance',
    'Detailed Statement of Cash Flows',
    'Condensed Statement of Cash Flows',
  ]);
});

test('Asks before exporting a Balance Sheet that does not balance', async ({ page }) => {
  await openWithAmounts(page, { ...BALANCED, accumulated_surplus_deficit: 600_000 });
  await openSingleOfficeReport(page);
  await page.getByRole('button', { name: /Export Excel/ }).first().click();
  await page.locator('[role=menuitem]:visible').first().click();
  await expect(page.getByText('The Balance Sheet does not balance')).toBeVisible();
  await expect(page.getByText(/a difference of ₱45,000\.00/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Continue anyway' }).click();
  expect((await download).suggestedFilename()).toMatch(/SFPosition\.xlsx$/);
});
