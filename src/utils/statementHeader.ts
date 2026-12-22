import { FinancialStatementType } from '../components/FinancialStatementSidebar';
import { IS_FUNDS_APP } from '../appVariant';

/**
 * Heading lines for a single office's statements (not Region VI Consolidated), laid out like
 * the final COA submission, one line each:
 *   Department of Education
 *   Regional Office No. VI
 *   Detailed Statement of Financial Position
 *   As at December 31, 2025
 *   (With Comparative Figures of 2024)   <- Region VI app, when the earlier year is shown
 */
export function singleOfficeHeaderLines(params: {
  officeName: string;
  statement: FinancialStatementType;
  isCondensed: boolean;
  year: string;
  priorYear: string;
  showComparative: boolean;
}): string[] {
  const { officeName, statement, isCondensed, year, priorYear, showComparative } = params;
  const title = statementTitle(statement, isCondensed);
  const date = statementDateLine(statement, year);
  // Funds app: always the Regional Office, with the fund named where "All Funds" goes.
  if (IS_FUNDS_APP) return ['Department of Education', 'Regional Office No. VI', title, fundLine(officeName), date];
  const office = officeName.trim() === 'Regional Office VI' ? 'Regional Office No. VI' : officeName.trim();
  return ['Department of Education', office, title, date, comparativeFiguresLine(statement, priorYear, showComparative)].filter(Boolean);
}

/**
 * Region VI app: the last heading line, naming the earlier year whose figures are shown beside
 * this year's. Empty when no earlier-year column is shown, for Budget vs. Actual (which has no
 * earlier-year column), and in the funds app.
 */
export function comparativeFiguresLine(statement: FinancialStatementType, priorYear: string, showComparative: boolean): string {
  if (IS_FUNDS_APP || !showComparative || !priorYear || statement === 'budget_comparison') return '';
  return `(With Comparative Figures of ${priorYear})`;
}

/** "Regular" -> "Regular Fund"; a name that already says Fund is kept as it is. */
export function fundLine(name: string): string {
  const n = name.trim();
  return /\bfunds?\b/i.test(n) ? n : `${n} Fund`;
}

export function statementDateLine(statement: FinancialStatementType, year: string): string {
  return statement === 'position' ? `As at December 31, ${year}` : `For the Year Ended December 31, ${year}`;
}

export function statementTitle(statement: FinancialStatementType, isCondensed: boolean): string {
  const kind = isCondensed ? 'Condensed' : 'Detailed';
  return (
    statement === 'net_assets'
      ? 'Statement of Changes in Net Assets/Equity'
      : statement === 'budget_comparison'
      ? 'Statement of Comparison of Budget and Actual Amounts'
      : statement === 'cash_flows'
      ? `${kind} Statement of Cash Flows`
      : statement === 'performance'
      ? `${kind} Statement of Financial Performance`
      : `${kind} Statement of Financial Position`);
}

/**
 * Heading lines of the consolidated report. Region app: "Consolidated …" statements of
 * Regional Office No. VI. Funds app: the Regional Office's own heading (all its funds).
 */
export function consolidatedHeaderLines(
  statement: FinancialStatementType,
  isCondensed: boolean,
  year: string,
  priorYear = '',
  showComparative = false
): string[] {
  const title = statementTitle(statement, isCondensed);
  return [
    'Department of Education',
    'Regional Office No. VI',
    IS_FUNDS_APP ? title : `Consolidated ${title}`,
    IS_FUNDS_APP ? 'All Funds' : '',
    statementDateLine(statement, year),
    comparativeFiguresLine(statement, priorYear, showComparative),
  ].filter(Boolean);
}

/** Heading of the Budget vs. Actual draft shown while encoding. */
export function budgetDraftHeaderLines(officeName: string, year: string, draft = false): string[] {
  const title = `Statement of Comparison of Budget and Actual Amounts${draft ? ' (Draft)' : ''}`;
  const date = `For the Year Ended December 31, ${year}`;
  if (IS_FUNDS_APP) return ['Department of Education', 'Regional Office No. VI', title, fundLine(officeName), date];
  return ['Department of Education', 'Regional Office No. VI', officeName, title, 'All Funds', date];
}
