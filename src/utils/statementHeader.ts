import { FinancialStatementType } from '../components/FinancialStatementSidebar';

/**
 * Heading lines for a single office's statements (not Region VI Consolidated), e.g.:
 *   Department of Education Regional Office No. VI
 *   DETAILED STATEMENT OF FINANCIAL POSITION
 *   As at December 31, 2025
 *   (with Comparative Figures for CY 2024)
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
  const office = officeName.trim() === 'Regional Office VI' ? 'Regional Office No. VI' : officeName.trim();
  const kind = isCondensed ? 'Condensed' : 'Detailed';
  const title =
    statement === 'net_assets'
      ? 'Statement of Changes in Net Assets/Equity'
      : statement === 'budget_comparison'
      ? 'Statement of Comparison of Budget and Actual Amounts'
      : statement === 'cash_flows'
      ? `${kind} Statement of Cash Flows`
      : statement === 'performance'
      ? `${kind} Statement of Financial Performance`
      : `${kind} Statement of Financial Position`;
  const date =
    statement === 'position' ? `As at December 31, ${year}` : `For the Year Ended December 31, ${year}`;
  return [
    `Department of Education ${office}`.trim(),
    title.toUpperCase(),
    date,
    ...(showComparative && statement !== 'budget_comparison'
      ? [`(with Comparative Figures for CY ${priorYear})`]
      : []),
  ];
}
