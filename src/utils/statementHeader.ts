import { FinancialStatementType } from '../components/FinancialStatementSidebar';

/**
 * Heading lines for a single office's statements (not Region VI Consolidated), laid out like
 * the final COA submission, one line each:
 *   Department of Education
 *   Regional Office No. VI
 *   Detailed Statement of Financial Position
 *   All Funds
 *   As at December 31, 2025
 */
export function singleOfficeHeaderLines(params: {
  officeName: string;
  statement: FinancialStatementType;
  isCondensed: boolean;
  year: string;
  priorYear: string;
  showComparative: boolean;
}): string[] {
  const { officeName, statement, isCondensed, year } = params;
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
  return ['Department of Education', office, title, 'All Funds', date].filter(Boolean);
}
