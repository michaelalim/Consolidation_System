import * as XLSX from 'xlsx';
import { FinancialStatementType } from '../components/FinancialStatementSidebar';
import { singleOfficeHeaderLines, consolidatedHeaderLines, comparativeFiguresLine } from './statementHeader';
import { IS_FUNDS_APP } from '../appVariant';
import { AGGREGATED_ACCUMULATED_DEPRECIATION_ID } from '../data/defaultLineItems';
import { Division, LineItemDefinition } from '../types/fs';
import { BudgetComparisonSummary } from './budgetComparisonCalculations';
import { calculateReport } from './calculations';
import { CashFlowsSummary } from './cashFlowCalculations';
import { buildCondensedPerformanceStructure } from './condensedPerformance';
import {
  CondensedCashFlowRowSpec,
  buildCondensedCashFlowsStructure,
} from './condensedCashFlows';
import { NetAssetsSummary } from './netAssetsCalculations';
import { arrangeStatementRows, isOtherReceivablesGroup } from './statementRows';
import { getEmptyLineChoices, getShowUacs } from './displaySettings';
import {
  ExcelCellSpec,
  ExcelColumnSpec,
  ExcelMergeSpec,
  ExportA4SheetSpec,
  exportA4ExcelMultiSheetWorkbook,
} from './excelExport';

type FSReport = ReturnType<typeof calculateReport>;

export interface StatementExcelExportParams {
  mode: 'divisional' | 'consolidated';
  selectedStatement: FinancialStatementType;
  selectedYear: string;
  priorYear: string;
  showComparative: boolean;
  isCondensed: boolean;
  hideZeroRows: boolean;
  searchQuery: string;
  divisionId?: string;
  divisionName?: string;
  divisionsReportingCount?: number;
  lineItems: LineItemDefinition[];
  statementLineItems: LineItemDefinition[];
  reportCurrent: FSReport;
  reportPrior: FSReport;
  cashFlowsSummaryCurrent: CashFlowsSummary;
  cashFlowsSummaryPrior: CashFlowsSummary;
  netAssetsSummaryCurrent: NetAssetsSummary;
  netAssetsSummaryPrior: NetAssetsSummary;
  budgetComparisonSummary: BudgetComparisonSummary;
  budgetComparisonNotes: Record<string, string>;
  condensedNotes: Record<string, string>;
  hasAggregatedDep?: boolean;
  excludedDivisionsCurr?: Division[];
  sectionsHierarchy: {
    [subsection: string]: {
      [group: string]: {
        [subgroup: string]: LineItemDefinition[];
      };
    };
  };
}

const numCell = (
  val: number,
  opts: Partial<ExcelCellSpec> = {}
): ExcelCellSpec => ({
  value: Math.abs(val) < 0.005 ? 0 : Math.round(val * 100) / 100,
  isNumber: true,
  align: 'right',
  ...opts,
});

const textCell = (
  value: string,
  opts: Partial<ExcelCellSpec> = {}
): ExcelCellSpec => ({
  value,
  isNumber: false,
  align: 'left',
  wrapText: true,
  ...opts,
});


/** Ordinary Excel row height for 11 pt Times New Roman, as in the final COA output. */
const STD_ROW_PT = 15;

const sumItemsNet = (items: LineItemDefinition[], report: FSReport): number =>
  items.reduce((sum, item) => {
    const v = report.values[item.id] || 0;
    return sum + (item.isContra ? -v : v);
  }, 0);

const sumSubgroupsNet = (
  subgroups: { [subgroup: string]: LineItemDefinition[] },
  report: FSReport
): number =>
  Object.values(subgroups).reduce((sum, items) => sum + sumItemsNet(items, report), 0);

/** Where each account's amount sits on a detailed sheet, so other cells can point at it. */
export interface ItemCell {
  r: number;
  /** +1 when the shown amount adds to totals as is, -1 when it must be subtracted. */
  fCur: number;
  fPrior: number;
}

export interface StatementSheetSpec extends ExportA4SheetSpec {
  itemCells?: Map<string, ItemCell>;
  amountCols?: { cur: number; prior: number };
}

/** A detailed sheet that a condensed sheet's amounts are linked to (Excel formulas). */
export interface SheetLink {
  sheetName: string;
  rows: ExportA4SheetSpec['rows'];
  itemCells: Map<string, ItemCell>;
  amountCols: { cur: number; prior: number };
}

interface PendingFormula {
  r: number;
  plus?: LineItemDefinition[];
  minus?: LineItemDefinition[];
  rowsPlus?: number[];
  rowsMinus?: number[];
}

const cellNumber = (cell: unknown): number | null => {
  if (cell && typeof cell === 'object' && 'value' in cell) {
    const v = (cell as ExcelCellSpec).value;
    return typeof v === 'number' ? v : null;
  }
  return typeof cell === 'number' ? cell : null;
};

const XLSX_encodeCol = (c: number) => XLSX.utils.encode_col(c);

const quoteSheet = (name: string) => `'${name.replace(/'/g, "''")}'`;

export const buildStatementSheetSpec = (
  params: StatementExcelExportParams,
  explicitSheetName?: string,
  link?: SheetLink
): StatementSheetSpec => {
  const {
    mode,
    selectedStatement,
    selectedYear,
    priorYear,
    showComparative,
    isCondensed,
    hideZeroRows,
    searchQuery,
    divisionName = '',
    divisionsReportingCount = 0,
    reportCurrent,
    reportPrior,
    statementLineItems,
    cashFlowsSummaryCurrent,
    cashFlowsSummaryPrior,
    netAssetsSummaryCurrent,
    netAssetsSummaryPrior,
    budgetComparisonSummary,
    budgetComparisonNotes,
    condensedNotes,
    hasAggregatedDep = false,
    sectionsHierarchy,
  } = params;

  const q = searchQuery.toLowerCase().trim();
  const isItemVisible = (item: LineItemDefinition): boolean => {
    if (mode === 'consolidated' && item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
      return false;
    }
    if (q) {
      const matches =
        item.name.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.subgroup && item.subgroup.toLowerCase().includes(q));
      if (!matches) return false;
    }
    const valCurr = reportCurrent.values[item.id] || 0;
    const valPrior = reportPrior.values[item.id] || 0;
    const isNonZero = valCurr !== 0 || (showComparative && valPrior !== 0);
    if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
      return isNonZero;
    }
    if (!hideZeroRows) return true;
    return isNonZero;
  };

  const isGroupVisible = (subgroups: { [subgroup: string]: LineItemDefinition[] }): boolean =>
    Object.values(subgroups).some((items) => items.some(isItemVisible));

  const isSubgroupVisible = (items: LineItemDefinition[]): boolean =>
    items.some(isItemVisible);

  // 1. BUDGET COMPARISON SHEET (6-Column A4 Layout)
  if (selectedStatement === 'budget_comparison') {
    const columns: ExcelColumnSpec[] = [
      { wch: 44 }, // Particulars (wide enough for the longest heading on one line)
      { wch: 9 },  // Notes
      { wch: 18 }, // Original
      { wch: 18 }, // Final
      { wch: 18 }, // Actual
      { wch: 18 }, // Difference
    ];
    const rows: (ExcelCellSpec | string | number | null)[][] = [];
    const merges: ExcelMergeSpec[] = [];
    const rowHeights: (number | undefined)[] = [];

    const titlePrefix = mode === 'consolidated' ? 'Consolidated ' : '';
    const headerLines =
      mode === 'divisional'
        ? singleOfficeHeaderLines({
            officeName: divisionName,
            statement: 'budget_comparison',
            isCondensed: false,
            year: selectedYear,
            priorYear,
            showComparative: false,
          })
        : IS_FUNDS_APP
        ? consolidatedHeaderLines('budget_comparison', false, selectedYear)
        : [
            'Department of Education',
            'Regional Office No. VI',
            `${titlePrefix}Statement of Comparison of Budget and Actual Amounts`,
            'All Funds',
            `For the Year Ended December 31, ${selectedYear}`,
          ];

    headerLines.forEach((line) => {
      const rIdx = rows.length;
      rows.push([textCell(line, { bold: true, align: 'center', wrapText: false })]);
      merges.push({ startRow: rIdx, startCol: 0, endRow: rIdx, endCol: 5 });
      rowHeights[rIdx] = STD_ROW_PT;
    });

    rows.push([]);
    rowHeights[rows.length - 1] = STD_ROW_PT;

    // 2-row table header (merges do NOT cross Col A->B so freeze xSplit="1" stays clean)
    const h1 = rows.length;
    rows.push([
      textCell('Particulars', { bold: true, align: 'center', allThinBorders: true }),
      textCell('Notes', { bold: true, align: 'center', allThinBorders: true }),
      textCell('Budgeted Amount', { bold: true, align: 'center', allThinBorders: true }),
      textCell('', { bold: true, align: 'center', allThinBorders: true }),
      textCell('Actual Amounts on Comparable Basis', { bold: true, align: 'center', allThinBorders: true }),
      textCell('Difference Final Budget and Actual', { bold: true, align: 'center', allThinBorders: true }),
    ]);
    rowHeights[h1] = STD_ROW_PT;

    const h2 = rows.length;
    rows.push([
      textCell('', { bold: true, align: 'center', allThinBorders: true }),
      textCell('', { bold: true, align: 'center', allThinBorders: true }),
      textCell('Original', { bold: true, align: 'center', allThinBorders: true }),
      textCell('Final', { bold: true, align: 'center', allThinBorders: true }),
      textCell('', { bold: true, align: 'center', allThinBorders: true }),
      textCell('', { bold: true, align: 'center', allThinBorders: true }),
    ]);
    rowHeights[h2] = STD_ROW_PT;

    merges.push(
      { startRow: h1, startCol: 0, endRow: h2, endCol: 0 },
      { startRow: h1, startCol: 1, endRow: h2, endCol: 1 },
      { startRow: h1, startCol: 2, endRow: h1, endCol: 3 },
      { startRow: h1, startCol: 4, endRow: h2, endCol: 4 },
      { startRow: h1, startCol: 5, endRow: h2, endCol: 5 }
    );

    const receiptRows = q
      ? budgetComparisonSummary.receipts.filter((r) => r.name.toLowerCase().includes(q))
      : budgetComparisonSummary.receipts;
    const paymentRows = q
      ? budgetComparisonSummary.payments.filter((r) => r.name.toLowerCase().includes(q))
      : budgetComparisonSummary.payments;

    const recHeadIdx = rows.length;
    rows.push([textCell('RECEIPTS', { bold: true })]);
    rowHeights[recHeadIdx] = STD_ROW_PT;

    receiptRows.forEach((r) => {
      rows.push([
        textCell(r.name, { indent: 2 }),
        textCell(budgetComparisonNotes[r.id] || '', { align: 'center' }),
        numCell(r.original),
        numCell(r.final),
        numCell(r.actual),
        numCell(r.difference),
      ]);
    });
    const totRecIdx = rows.length;
    rows.push([
      textCell('Total Receipts', { bold: true, indent: 2 }),
      textCell(''),
      numCell(budgetComparisonSummary.totalReceipts.original, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
      numCell(budgetComparisonSummary.totalReceipts.final, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
      numCell(budgetComparisonSummary.totalReceipts.actual, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
      numCell(budgetComparisonSummary.totalReceipts.difference, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
    ]);
    rowHeights[totRecIdx] = STD_ROW_PT;

    rows.push([]);
    rowHeights[rows.length - 1] = STD_ROW_PT;

    const payHeadIdx = rows.length;
    rows.push([textCell('PAYMENTS', { bold: true })]);
    rowHeights[payHeadIdx] = STD_ROW_PT;

    paymentRows.forEach((r) => {
      rows.push([
        textCell(r.name, { indent: 2 }),
        textCell(budgetComparisonNotes[r.id] || '', { align: 'center' }),
        numCell(r.original),
        numCell(r.final),
        numCell(r.actual),
        numCell(r.difference),
      ]);
    });
    const totPayIdx = rows.length;
    rows.push([
      textCell('Total Payments', { bold: true, indent: 2 }),
      textCell(''),
      numCell(budgetComparisonSummary.totalPayments.original, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
      numCell(budgetComparisonSummary.totalPayments.final, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
      numCell(budgetComparisonSummary.totalPayments.actual, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
      numCell(budgetComparisonSummary.totalPayments.difference, { bold: true, topBorder: 'thin', bottomBorder: 'thin' }),
    ]);
    rowHeights[totPayIdx] = STD_ROW_PT;

    rows.push([]);
    rowHeights[rows.length - 1] = STD_ROW_PT;

    const netIdx = rows.length;
    rows.push([
      textCell('NET RECEIPTS/PAYMENT', { bold: true, topBorder: 'thin', bottomBorder: 'double' }),
      textCell('', { topBorder: 'thin', bottomBorder: 'double' }),
      numCell(budgetComparisonSummary.netReceiptsPayments.original, { bold: true, topBorder: 'thin', bottomBorder: 'double' }),
      numCell(budgetComparisonSummary.netReceiptsPayments.final, { bold: true, topBorder: 'thin', bottomBorder: 'double' }),
      numCell(budgetComparisonSummary.netReceiptsPayments.actual, { bold: true, topBorder: 'thin', bottomBorder: 'double' }),
      numCell(budgetComparisonSummary.netReceiptsPayments.difference, { bold: true, topBorder: 'thin', bottomBorder: 'double' }),
    ]);
    rowHeights[netIdx] = 17;

    return {
      sheetName: explicitSheetName || 'Budget vs Actual',
      rows,
      columns,
      rowHeights,
      merges,
      orientation: 'portrait',
      showGridLines: false,
      defaultRowHeight: STD_ROW_PT,
      freeze: { row: h2 + 1, col: 0 },
    };
  }

  // Document Title & Header Lines for Position, Performance, Cash Flows, Net Assets
  const stmtTitleBase =
    selectedStatement === 'cash_flows'
      ? isCondensed
        ? 'Condensed Statement of Cash Flows'
        : 'Detailed Statement of Cash Flows'
      : selectedStatement === 'performance'
      ? isCondensed
        ? 'Condensed Statement of Financial Performance'
        : 'Statement of Financial Performance'
      : selectedStatement === 'net_assets'
      ? 'Statement of Changes in Net Assets/Equity'
      : isCondensed
      ? 'Statement of Financial Position'
      : 'Detailed Statement of Financial Position';

  // Consolidated statements always say "Detailed" or "Condensed" (e.g. "Consolidated Detailed
  // Statement of Financial Performance"). Single-office titles are unchanged for now.
  const consolidatedTitleBase =
    selectedStatement === 'performance' && !isCondensed
      ? 'Detailed Statement of Financial Performance'
      : selectedStatement === 'position' && isCondensed
      ? 'Condensed Statement of Financial Position'
      : stmtTitleBase;
  const stmtTitle =
    mode === 'consolidated' ? `Consolidated ${consolidatedTitleBase}` : stmtTitleBase;

  const dateLabel =
    selectedStatement === 'position'
      ? `As at December 31, ${selectedYear}`
      : `For the Year Ended December 31, ${selectedYear}`;

  const hasCondensedNoteCol =
    (selectedStatement === 'position' || selectedStatement === 'performance') &&
    isCondensed;
  const totalCols = hasCondensedNoteCol
    ? showComparative
      ? 4
      : 3
    : showComparative
    ? 3
    : 2;

  const columns: ExcelColumnSpec[] = hasCondensedNoteCol
    ? showComparative
      ? [{ wch: 48 }, { wch: 9 }, { wch: 21 }, { wch: 21 }]
      : [{ wch: 62 }, { wch: 10 }, { wch: 23 }]
    : showComparative
    ? [{ wch: 58 }, { wch: 21 }, { wch: 21 }]
    : [{ wch: 74 }, { wch: 23 }];

  const rows: (ExcelCellSpec | string | number | null)[][] = [];
  const merges: ExcelMergeSpec[] = [];
  const rowHeights: (number | undefined)[] = [];

  const headerLines =
    mode === 'divisional'
      ? singleOfficeHeaderLines({
          officeName: divisionName,
          statement: selectedStatement,
          isCondensed,
          year: selectedYear,
          priorYear,
          showComparative,
        })
      : IS_FUNDS_APP
      ? consolidatedHeaderLines(selectedStatement, isCondensed, selectedYear)
      : [
          'Department of Education',
          'Regional Office No. VI',
          stmtTitle,
          'All Funds',
          dateLabel,
          comparativeFiguresLine(selectedStatement, priorYear, showComparative),
        ].filter(Boolean);

  // Title lines: one per row, bold, centred across every column (merged, so it centres in any Excel).
  headerLines.forEach((line) => {
    const rIdx = rows.length;
    rows.push([textCell(line, { bold: true, align: 'center', wrapText: false })]);
    merges.push({ startRow: rIdx, startCol: 0, endRow: rIdx, endCol: totalCols - 1 });
    rowHeights[rIdx] = STD_ROW_PT;
  });

  rows.push([]);
  rowHeights[rows.length - 1] = STD_ROW_PT;

  const itemCells = new Map<string, ItemCell>();
  const pendingFormulas: PendingFormula[] = [];
  const amountCols = { cur: hasCondensedNoteCol ? 2 : 1, prior: hasCondensedNoteCol ? 3 : 2 };

  const showUacs = !isCondensed && getShowUacs();
  const accountLabel = (item: LineItemDefinition): string =>
    showUacs && item.uacs ? `${item.uacs} - ${item.name}` : item.name;

  const pushStdRow = (
    label: string,
    currVal: number | null,
    priorVal: number | null,
    opts: {
      indent?: number;
      bold?: boolean;
      italic?: boolean;
      topBorder?: 'thin';
      bottomBorder?: 'thin' | 'double';
      note?: string;
      minHeight?: number;
      /** Bold amounts with a plain label (sub-group totals, as in the final COA output). */
      numBold?: boolean;
      /** This row is one account's own amount (remembered so totals can point at it). */
      item?: LineItemDefinition;
      rawCurr?: number;
      rawPrior?: number;
      /** Make the amount an Excel formula: these accounts added (and minus ones subtracted)… */
      items?: LineItemDefinition[];
      minusItems?: LineItemDefinition[];
      /** …or these rows of this sheet added / subtracted. */
      rowsPlus?: number[];
      rowsMinus?: number[];
    } = {}
  ): number => {
    const numBold = opts.bold || opts.numBold;
    const labelCell = textCell(label, {
      // Each level steps in about as far as the final COA output (two Excel indent units).
      indent: opts.indent ? opts.indent * 2 : undefined,
      bold: opts.bold,
      italic: opts.italic,
    });
    const currCell =
      currVal === null
        ? textCell('', { topBorder: opts.topBorder, bottomBorder: opts.bottomBorder })
        : numCell(currVal, {
            bold: numBold,
            topBorder: opts.topBorder,
            bottomBorder: opts.bottomBorder,
          });
    const priorCell =
      priorVal === null
        ? textCell('', { topBorder: opts.topBorder, bottomBorder: opts.bottomBorder })
        : numCell(priorVal, {
            bold: numBold,
            topBorder: opts.topBorder,
            bottomBorder: opts.bottomBorder,
          });

    const rIdx = rows.length;
    if (hasCondensedNoteCol) {
      const noteCell = textCell(opts.note ?? '', {
        align: 'center',
        bold: Boolean(opts.note),
      });
      rows.push(
        showComparative
          ? [labelCell, noteCell, currCell, priorCell]
          : [labelCell, noteCell, currCell]
      );
    } else {
      rows.push(showComparative ? [labelCell, currCell, priorCell] : [labelCell, currCell]);
    }

    if (opts.bottomBorder === 'double') {
      rowHeights[rIdx] = 17;
    }

    if (opts.item) {
      const it = opts.item;
      const factor = (shown: number | null, raw: number | undefined) => {
        const base = raw ?? shown ?? 0;
        const net = it.isContra ? -base : base;
        // An empty row: follow how this row shows amounts (contra rows given a raw amount
        // show it as negative, so a figure typed there later is added as typed).
        if (shown === null || Math.abs(shown) < 0.005) return it.isContra && raw === undefined ? -1 : 1;
        return Math.sign(net) === Math.sign(shown) ? 1 : -1;
      };
      itemCells.set(it.id, {
        r: rIdx,
        fCur: factor(currVal, opts.rawCurr),
        fPrior: factor(priorVal, opts.rawPrior),
      });
    }
    if (opts.items || opts.minusItems || opts.rowsPlus || opts.rowsMinus) {
      pendingFormulas.push({
        r: rIdx,
        plus: opts.items,
        minus: opts.minusItems,
        rowsPlus: opts.rowsPlus,
        rowsMinus: opts.rowsMinus,
      });
    }
    return rIdx;
  };

  const pushItemRow = (
    item: LineItemDefinition,
    label: string,
    currVal: number | null,
    priorVal: number | null,
    opts: Parameters<typeof pushStdRow>[3] = {}
  ) => pushStdRow(label, currVal, priorVal, { ...opts, item });

  // One ordinary blank row between blocks (never two in a row).
  const pushSpacer = () => {
    const last = rows[rows.length - 1];
    if (last && last.length === 0) return;
    const rIdx = rows.length;
    rows.push([]);
    rowHeights[rIdx] = STD_ROW_PT;
  };

  // Column Header Row (this row stays frozen at top along with title block; Col A stays frozen at left)
  const colHeadIdx = rows.length;
  if (hasCondensedNoteCol) {
    const condensedFirstHeader =
      selectedStatement === 'position' ? 'PARTICULARS' : '';
    rows.push(
      showComparative
        ? [
            textCell(condensedFirstHeader, { bold: true, bottomBorder: 'thin' }),
            textCell('Note', { bold: true, align: 'center', bottomBorder: 'thin' }),
            textCell(selectedYear, { bold: true, align: 'center', bottomBorder: 'thin' }),
            textCell(priorYear, { bold: true, align: 'center', bottomBorder: 'thin' }),
          ]
        : [
            textCell(condensedFirstHeader, { bold: true, bottomBorder: 'thin' }),
            textCell('Note', { bold: true, align: 'center', bottomBorder: 'thin' }),
            textCell(selectedYear, { bold: true, align: 'center', bottomBorder: 'thin' }),
          ]
    );
  } else {
    const firstHeader =
      selectedStatement === 'position'
        ? 'ASSETS'
        : selectedStatement === 'performance'
        ? 'ACCOUNT TITLE'
        : selectedStatement === 'cash_flows'
        ? 'CASH FLOW ACTIVITY'
        : 'PARTICULARS';
    const yearsOwnRow = selectedStatement === 'position';
    rows.push(
      showComparative
        ? [
            textCell(yearsOwnRow ? '' : firstHeader, { bold: true }),
            textCell(selectedYear, { bold: true, align: 'center', bottomBorder: 'thin' }),
            textCell(priorYear, { bold: true, align: 'center', bottomBorder: 'thin' }),
          ]
        : [
            textCell(yearsOwnRow ? '' : firstHeader, { bold: true }),
            textCell(selectedYear, { bold: true, align: 'center', bottomBorder: 'thin' }),
          ]
    );
  }
  rowHeights[colHeadIdx] = STD_ROW_PT;
  if (!hasCondensedNoteCol && selectedStatement === 'position') {
    pushStdRow('ASSETS', null, null, { bold: true });
  } else {
    pushSpacer();
  }

  // 2. STATEMENT OF FINANCIAL POSITION
  if (selectedStatement === 'position') {
    if (isCondensed) {
      const sectionItems = (name: string): LineItemDefinition[] =>
        Object.values(sectionsHierarchy[name] || {}).flatMap((sg) => Object.values(sg).flat());
      pushStdRow('ASSETS', null, null, { bold: true, minHeight: 22 });
      pushStdRow('Current Assets', null, null, { bold: true });
      if (sectionsHierarchy['Current Assets']) {
        Object.entries(sectionsHierarchy['Current Assets']).forEach(([groupName, subgroups]) => {
          if (hideZeroRows && !isGroupVisible(subgroups)) return;
          pushStdRow(
            groupName,
            sumSubgroupsNet(subgroups, reportCurrent),
            sumSubgroupsNet(subgroups, reportPrior),
            { indent: 1, note: condensedNotes[groupName] ?? '', items: Object.values(subgroups).flat() }
          );
        });
      }
      const tcaRow = pushStdRow('Total Current Assets', reportCurrent.totalCurrentAssets, reportPrior.totalCurrentAssets, {
        indent: 1,
        bold: true,
        topBorder: 'thin',
        items: sectionItems('Current Assets'),
      });

      pushSpacer();
      pushStdRow('Non-Current Assets', null, null, { bold: true });
      if (sectionsHierarchy['Non-Current Assets']) {
        Object.entries(sectionsHierarchy['Non-Current Assets']).forEach(([groupName, subgroups]) => {
          if (hideZeroRows && !isGroupVisible(subgroups)) return;
          pushStdRow(
            groupName,
            sumSubgroupsNet(subgroups, reportCurrent),
            sumSubgroupsNet(subgroups, reportPrior),
            { indent: 1, note: condensedNotes[groupName] ?? '', items: Object.values(subgroups).flat() }
          );
        });
      }
      const tncaRow = pushStdRow(
        'Total Non-Current Assets',
        reportCurrent.totalNonCurrentAssets,
        reportPrior.totalNonCurrentAssets,
        { indent: 1, bold: true, topBorder: 'thin', items: sectionItems('Non-Current Assets') }
      );
      const taRow = pushStdRow('TOTAL ASSETS', reportCurrent.totalAssets, reportPrior.totalAssets, {
        bold: true,
        topBorder: 'thin',
        bottomBorder: 'double',
        rowsPlus: [tcaRow, tncaRow],
      });

      pushSpacer();
      pushStdRow('LIABILITIES', null, null, { bold: true, minHeight: 22 });
      pushStdRow('Current Liabilities', null, null, { bold: true });
      if (sectionsHierarchy['Current Liabilities']) {
        Object.entries(sectionsHierarchy['Current Liabilities']).forEach(([groupName, subgroups]) => {
          if (hideZeroRows && !isGroupVisible(subgroups)) return;
          pushStdRow(
            groupName,
            sumSubgroupsNet(subgroups, reportCurrent),
            sumSubgroupsNet(subgroups, reportPrior),
            { indent: 1, note: condensedNotes[groupName] ?? '', items: Object.values(subgroups).flat() }
          );
        });
      }
      pushStdRow(
        'Total Current Liabilities',
        reportCurrent.totalCurrentLiabilities,
        reportPrior.totalCurrentLiabilities,
        { indent: 1, bold: true, topBorder: 'thin', items: sectionItems('Current Liabilities') }
      );
      const tlRow = pushStdRow('TOTAL LIABILITIES', reportCurrent.totalLiabilities, reportPrior.totalLiabilities, {
        bold: true,
        topBorder: 'thin',
        bottomBorder: 'thin',
        items: [...sectionItems('Current Liabilities'), ...sectionItems('Non-Current Liabilities')],
      });
      const netRow = pushStdRow(
        'Total Assets less Total Liabilities',
        reportCurrent.netAssetsEquity,
        reportPrior.netAssetsEquity,
        { bold: true, bottomBorder: 'double', rowsPlus: [taRow], rowsMinus: [tlRow] }
      );

      pushSpacer();
      pushStdRow('NET ASSETS/EQUITY', null, null, { bold: true, minHeight: 22 });
      const accRow = pushStdRow('Accumulated Surplus/(Deficit)', reportCurrent.netAssetsEquity, reportPrior.netAssetsEquity, {
        rowsPlus: [netRow],
      });
      pushStdRow('Total Net Assets/Equity', reportCurrent.netAssetsEquity, reportPrior.netAssetsEquity, {
        bold: true,
        topBorder: 'thin',
        bottomBorder: 'double',
        rowsPlus: [accRow],
      });
    } else {
      // Detailed Statement of Financial Position
      const pushPositionItems = (items: LineItemDefinition[], indentLevel: number) => {
        const isAggregateContraGroup = isOtherReceivablesGroup(items);
        const visibleItems: LineItemDefinition[] = [];
        let baseVisible = false;
        arrangeStatementRows(items, hideZeroRows, getEmptyLineChoices(), (i) =>
          (reportCurrent.values[i.id] || 0) !== 0 || (showComparative && (reportPrior.values[i.id] || 0) !== 0)
        ).forEach((item) => {
          if (mode === 'consolidated' && item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) return;
          const valCurr = reportCurrent.values[item.id] || 0;
          const valPrior = reportPrior.values[item.id] || 0;
          const isNonZero = valCurr !== 0 || (showComparative && valPrior !== 0);

          if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
            if (isNonZero) visibleItems.push(item);
            return;
          }
          if (!item.isContra) {
            const itemVisible = !hideZeroRows || isNonZero;
            baseVisible = isAggregateContraGroup ? baseVisible || itemVisible : itemVisible;
            if (itemVisible) visibleItems.push(item);
          } else if (!hideZeroRows || isNonZero || baseVisible) {
            visibleItems.push(item);
          }
        });

        let runningBaseCurr = 0;
        let runningBasePrior = 0;
        let hasContra = false;
        let blockItems: LineItemDefinition[] = [];

        visibleItems.forEach((item, idx) => {
          const valCurr = reportCurrent.values[item.id] || 0;
          const valPrior = reportPrior.values[item.id] || 0;
          const displayCurr = item.isContra && valCurr > 0 ? -valCurr : valCurr;
          const displayPrior = item.isContra && valPrior > 0 ? -valPrior : valPrior;

          if (!item.isContra) {
            if (isAggregateContraGroup) {
              runningBaseCurr += valCurr;
              runningBasePrior += valPrior;
              blockItems.push(item);
            } else {
              runningBaseCurr = valCurr;
              runningBasePrior = valPrior;
              blockItems = [item];
            }
            hasContra = false;
          } else {
            runningBaseCurr -= valCurr;
            runningBasePrior -= valPrior;
            blockItems.push(item);
            hasContra = true;
          }

          pushItemRow(item, accountLabel(item), displayCurr, displayPrior, {
            rawCurr: valCurr,
            rawPrior: valPrior,
            indent: indentLevel,
            bold: item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID,
            italic: Boolean(item.isContra) && /^Allowance/i.test(item.name),
          });

          if (hasContra) {
            const nextItem = visibleItems[idx + 1];
            if (!nextItem || !nextItem.isContra) {
              pushStdRow('Net Value', runningBaseCurr, runningBasePrior, {
                indent: indentLevel,
                topBorder: 'thin',
                items: blockItems,
              });
              // A blank line after each account / allowance / net value block.
              if (idx < visibleItems.length - 1) pushSpacer();
              hasContra = false;
              if (isAggregateContraGroup) {
                runningBaseCurr = 0;
                runningBasePrior = 0;
                blockItems = [];
              }
            }
          }
        });
      };

      const renderPosSubsection = (subsectionName: string) => {
        const groups = sectionsHierarchy[subsectionName];
        if (!groups) return;
        Object.entries(groups).forEach(([groupName, subgroups]) => {
          if (hideZeroRows && !isGroupVisible(subgroups)) return;
          pushStdRow(
            groupName,
            sumSubgroupsNet(subgroups, reportCurrent),
            sumSubgroupsNet(subgroups, reportPrior),
            { indent: 1, bold: true, bottomBorder: 'thin', items: Object.values(subgroups).flat() }
          );
          pushSpacer();
          Object.entries(subgroups).forEach(([subgroupName, items]) => {
            if (hideZeroRows && !isSubgroupVisible(items)) return;
            const showSubHeader = subgroupName !== 'General' && subgroupName !== groupName;
            if (showSubHeader) {
              pushStdRow(subgroupName, sumItemsNet(items, reportCurrent), sumItemsNet(items, reportPrior), {
                indent: 2,
                numBold: true,
                bottomBorder: 'thin',
                items,
              });
            }
            pushPositionItems(items, showSubHeader ? 3 : 2);
            pushSpacer();
          });
          if (mode === 'divisional' && groupName === 'Property, Plant and Equipment' && hasAggregatedDep) {
            pushStdRow(
              'Property, Plant and Equipment (Net)',
              sumSubgroupsNet(subgroups, reportCurrent),
              sumSubgroupsNet(subgroups, reportPrior),
              { indent: 2, bold: true, topBorder: 'thin', items: Object.values(subgroups).flat() }
            );
          }
        });
      };
      const sectionItems = (name: string): LineItemDefinition[] =>
        Object.values(sectionsHierarchy[name] || {}).flatMap((sg) => Object.values(sg).flat());

      pushStdRow('Current Assets', null, null, { bold: true });
      pushSpacer();
      renderPosSubsection('Current Assets');
      const tcaRow = pushStdRow('Total Current Assets', reportCurrent.totalCurrentAssets, reportPrior.totalCurrentAssets, {
        indent: 1,
        bold: true,
        topBorder: 'thin',
        items: sectionItems('Current Assets'),
      });

      pushSpacer();
      pushStdRow('Non-Current Assets', null, null, { bold: true });
      pushSpacer();
      renderPosSubsection('Non-Current Assets');
      const tncaRow = pushStdRow(
        'Total Non-Current Assets',
        reportCurrent.totalNonCurrentAssets,
        reportPrior.totalNonCurrentAssets,
        { indent: 1, bold: true, topBorder: 'thin', items: sectionItems('Non-Current Assets') }
      );
      pushSpacer();
      const taRow = pushStdRow('TOTAL ASSETS', reportCurrent.totalAssets, reportPrior.totalAssets, {
        bold: true,
        topBorder: 'thin',
        bottomBorder: 'double',
        rowsPlus: [tcaRow, tncaRow],
      });

      pushSpacer();
      pushStdRow('LIABILITIES', null, null, { bold: true, minHeight: 22 });
      pushStdRow('Current Liabilities', null, null, { bold: true });
      pushSpacer();
      renderPosSubsection('Current Liabilities');
      const tclRow = pushStdRow(
        'Total Current Liabilities',
        reportCurrent.totalCurrentLiabilities,
        reportPrior.totalCurrentLiabilities,
        { indent: 1, bold: true, topBorder: 'thin', items: sectionItems('Current Liabilities') }
      );
      const tnclRow = pushStdRow(
        'Total Non-Current Liabilities',
        reportCurrent.totalNonCurrentLiabilities,
        reportPrior.totalNonCurrentLiabilities,
        { indent: 1, bold: true, items: sectionItems('Non-Current Liabilities') }
      );
      pushSpacer();
      const tlRow = pushStdRow('Total Liabilities', reportCurrent.totalLiabilities, reportPrior.totalLiabilities, {
        indent: 1,
        bold: true,
        topBorder: 'thin',
        rowsPlus: [tclRow, tnclRow],
      });
      pushSpacer();
      const netRow = pushStdRow(
        'Total Assets less Total Liabilities',
        reportCurrent.netAssetsEquity,
        reportPrior.netAssetsEquity,
        { bold: true, topBorder: 'thin', rowsPlus: [taRow], rowsMinus: [tlRow] }
      );

      pushSpacer();
      pushStdRow('Net Assets/Equity', null, null, { bold: true, minHeight: 22 });
      if (sectionsHierarchy['Net Assets/Equity']) {
        Object.entries(sectionsHierarchy['Net Assets/Equity']).forEach(([groupName, subgroups]) => {
          pushStdRow(
            groupName,
            sumSubgroupsNet(subgroups, reportCurrent),
            sumSubgroupsNet(subgroups, reportPrior),
            { indent: 1, bold: true, items: Object.values(subgroups).flat() }
          );
          Object.values(subgroups)
            .flat()
            .forEach((item) => {
              const vc = reportCurrent.values[item.id] || 0;
              const vp = reportPrior.values[item.id] || 0;
              if (hideZeroRows && vc === 0 && (!showComparative || vp === 0)) return;
              pushItemRow(item,accountLabel(item), vc, vp, { indent: 2 });
            });
        });
      }
      pushSpacer();
      pushStdRow('Total Net Assets/Equity', reportCurrent.netAssetsEquity, reportPrior.netAssetsEquity, {
        bold: true,
        topBorder: 'thin',
        bottomBorder: 'double',
        items: sectionItems('Net Assets/Equity'),
      });
    }
  } else if (selectedStatement === 'performance') {
    if (isCondensed) {
      const condensedPerf = buildCondensedPerformanceStructure(statementLineItems);
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = (label: string, items: LineItemDefinition[]) => {
        if (!q) return true;
        if (label.toLowerCase().includes(q)) return true;
        return items.some(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            it.group.toLowerCase().includes(q) ||
            (it.subgroup && it.subgroup.toLowerCase().includes(q))
        );
      };

      const revRows: number[] = [];
      const expRows: number[] = [];
      pushStdRow('Revenue', null, null, { bold: true, minHeight: 22 });
      condensedPerf.revenueRows.forEach((row) => {
        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
        if (!matchesSearch(row.label, row.items)) return;
        if (
          hideZeroRows &&
          Math.abs(currVal) < 0.005 &&
          (!showComparative || Math.abs(priorVal) < 0.005)
        ) {
          return;
        }
        revRows.push(pushStdRow(row.label, currVal, priorVal, {
          indent: 1,
          note: condensedNotes[row.noteKey] ?? '',
          items: row.items,
        }));
      });
      condensedPerf.extraRevenueRows.forEach((row) => {
        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
        if (!matchesSearch(row.label, row.items)) return;
        if (
          Math.abs(currVal) < 0.005 &&
          (!showComparative || Math.abs(priorVal) < 0.005)
        ) {
          return;
        }
        revRows.push(pushStdRow(row.label, currVal, priorVal, {
          indent: 1,
          note: condensedNotes[row.noteKey] ?? '',
          items: row.items,
        }));
      });
      const totRevRow = pushStdRow(
        'Total Revenue',
        condensedPerf.getTotalRevenue(reportCurrent),
        condensedPerf.getTotalRevenue(reportPrior),
        { indent: 1, bold: true, topBorder: 'thin', bottomBorder: 'thin', rowsPlus: revRows }
      );

      pushSpacer();
      pushStdRow('Less: Current Operating Expenses', null, null, {
        bold: true,
        minHeight: 22,
      });
      condensedPerf.expenseRows.forEach((row) => {
        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
        if (!matchesSearch(row.label, row.items)) return;
        if (
          hideZeroRows &&
          Math.abs(currVal) < 0.005 &&
          (!showComparative || Math.abs(priorVal) < 0.005)
        ) {
          return;
        }
        expRows.push(pushStdRow(row.label, currVal, priorVal, {
          indent: 1,
          note: condensedNotes[row.noteKey] ?? '',
          items: row.items,
        }));
      });
      condensedPerf.extraExpenseRows.forEach((row) => {
        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
        if (!matchesSearch(row.label, row.items)) return;
        if (
          Math.abs(currVal) < 0.005 &&
          (!showComparative || Math.abs(priorVal) < 0.005)
        ) {
          return;
        }
        expRows.push(pushStdRow(row.label, currVal, priorVal, {
          indent: 1,
          note: condensedNotes[row.noteKey] ?? '',
          items: row.items,
        }));
      });
      const totExpRow = pushStdRow(
        'Total Current Operating Expenses',
        condensedPerf.getTotalExpenses(reportCurrent),
        condensedPerf.getTotalExpenses(reportPrior),
        { indent: 1, bold: true, topBorder: 'thin', bottomBorder: 'thin', rowsPlus: expRows }
      );

      pushSpacer();
      const finalParts: number[] = [];
      finalParts.push(pushStdRow(
        'Surplus/(Deficit) from Current Operations',
        condensedPerf.getOperatingSurplus(reportCurrent),
        condensedPerf.getOperatingSurplus(reportPrior),
        { bold: true, bottomBorder: 'thin', rowsPlus: [totRevRow], rowsMinus: [totExpRow] }
      ));

      const currNetSub = condensedPerf.getNetSubsidy(reportCurrent);
      const priorNetSub = condensedPerf.getNetSubsidy(reportPrior);
      if (
        matchesSearch('Net Financial Assistance/Subsidy', condensedPerf.trItems) &&
        (!hideZeroRows ||
          Math.abs(currNetSub) >= 0.005 ||
          (showComparative && Math.abs(priorNetSub) >= 0.005) ||
          condensedPerf.trItems.some(isItemVisible))
      ) {
        finalParts.push(pushStdRow('Net Financial Assistance/Subsidy', currNetSub, priorNetSub, {
          indent: 1,
          bold: true,
          note: condensedNotes['Net Financial Assistance/Subsidy'] ?? '',
          items: condensedPerf.trItems.filter((i) => !i.group.startsWith('Less:')),
          minusItems: condensedPerf.trItems.filter((i) => i.group.startsWith('Less:')),
        }));
      }

      const currOtherOp = condensedPerf.getOtherOperatingIncome(reportCurrent);
      const priorOtherOp = condensedPerf.getOtherOperatingIncome(reportPrior);
      if (
        matchesSearch('Other Operating Income', [
          ...condensedPerf.nonOpItems,
          ...condensedPerf.lossItems,
        ]) &&
        (!hideZeroRows ||
          Math.abs(currOtherOp) >= 0.005 ||
          (showComparative && Math.abs(priorOtherOp) >= 0.005) ||
          condensedPerf.nonOpItems.some(isItemVisible) ||
          condensedPerf.lossItems.some(isItemVisible))
      ) {
        finalParts.push(pushStdRow('Other Operating Income', currOtherOp, priorOtherOp, {
          indent: 1,
          bold: true,
          note: condensedNotes['Other Operating Income'] ?? '',
          // Loss rows on the detailed sheet already show as negative amounts.
          items: [...condensedPerf.nonOpItems, ...condensedPerf.lossItems],
        }));
      }

      pushSpacer();
      pushStdRow(
        'Surplus/(Deficit) for the period',
        condensedPerf.getNetSurplus(reportCurrent),
        condensedPerf.getNetSurplus(reportPrior),
        { bold: true, topBorder: 'thin', bottomBorder: 'double', rowsPlus: finalParts }
      );
    } else {
      const perfItems = statementLineItems;
      const revItems = perfItems.filter((i) => i.section === 'REVENUE');
      const expItems = perfItems.filter((i) => i.section === 'EXPENSES');
      const trItems = perfItems.filter((i) => i.section === 'TRANSFERS');
      const trFromItems = trItems.filter((i) => !i.group.startsWith('Less:'));
      const trToItems = trItems.filter((i) => i.group.startsWith('Less:'));
      const nonOpItems = perfItems.filter((i) => i.section === 'NON_OPERATING');
      const lossItems = perfItems.filter((i) => i.section === 'LOSSES');

    const groupByKey = (items: LineItemDefinition[], getKey: (it: LineItemDefinition) => string) => {
      const map = new Map<string, LineItemDefinition[]>();
      items.forEach((it) => {
        const k = getKey(it);
        const list = map.get(k) || [];
        list.push(it);
        map.set(k, list);
      });
      return Array.from(map.entries());
    };

    const sumLossAbs = (report: FSReport) =>
      lossItems.reduce((sum, item) => sum + Math.abs(report.values[item.id] || 0), 0);
    const getNetTransfers = (report: FSReport) =>
      sumItemsNet(trFromItems, report) - sumItemsNet(trToItems, report);

    const pushPerfGroup = (groupName: string, items: LineItemDefinition[], showGroupTotal: boolean) => {
      const subgroups = groupByKey(items, (i) => i.subgroup || '__NONE__');
      const hasRealSubgroups = subgroups.some(([sg]) => sg !== '__NONE__');
      pushStdRow(
        groupName,
        isCondensed || !hasRealSubgroups ? sumItemsNet(items, reportCurrent) : null,
        isCondensed || !hasRealSubgroups ? sumItemsNet(items, reportPrior) : null,
        { indent: 1, bold: !isCondensed, items }
      );
      if (!isCondensed) {
        subgroups.forEach(([sgName, sgItems]) => {
          const vis = sgItems.filter(isItemVisible);
          if (hideZeroRows && vis.length === 0) return;
          const isSub = sgName !== '__NONE__';
          if (isSub) {
            pushStdRow(sgName, null, null, { indent: 2, bold: true });
          }
          vis.forEach((item) => {
            pushItemRow(item,
              accountLabel(item),
              reportCurrent.values[item.id] || 0,
              reportPrior.values[item.id] || 0,
              { indent: isSub ? 3 : 2 }
            );
          });
          if (isSub) {
            pushStdRow(`Total ${sgName}`, sumItemsNet(sgItems, reportCurrent), sumItemsNet(sgItems, reportPrior), {
              indent: 3,
              bold: true,
              topBorder: 'thin',
              items: sgItems,
            });
            pushSpacer();
          }
        });
        if (showGroupTotal) {
          pushStdRow(`Total ${groupName}`, sumItemsNet(items, reportCurrent), sumItemsNet(items, reportPrior), {
            indent: 1,
            bold: true,
            topBorder: 'thin',
            items,
          });
        }
        pushSpacer();
      }
    };

    pushStdRow('REVENUE', null, null, { bold: true, minHeight: 22 });
    pushSpacer();
    groupByKey(revItems, (i) => i.group).forEach(([groupName, items]) => {
      if (hideZeroRows && items.filter(isItemVisible).length === 0) return;
      pushPerfGroup(groupName, items, groupName === 'Miscellaneous Income' || groupName === 'Gains');
    });
    const dTotRev = pushStdRow('Total Revenue', sumItemsNet(revItems, reportCurrent), sumItemsNet(revItems, reportPrior), {
      indent: 1,
      bold: true,
      topBorder: 'thin',
      items: revItems,
    });

    pushSpacer();
    pushStdRow('LESS: CURRENT OPERATING EXPENSES', null, null, { bold: true, minHeight: 22 });
    pushSpacer();
    groupByKey(expItems, (i) => i.group).forEach(([groupName, items]) => {
      if (hideZeroRows && items.filter(isItemVisible).length === 0) return;
      pushPerfGroup(groupName, items, true);
    });
    const dTotExp = pushStdRow(
      'Current Operating Expenses',
      sumItemsNet(expItems, reportCurrent),
      sumItemsNet(expItems, reportPrior),
      { indent: 1, bold: true, topBorder: 'thin', items: expItems }
    );

    pushSpacer();
    const dFinalParts: number[] = [];
    dFinalParts.push(pushStdRow(
      'Surplus/(Deficit) from Current Operations',
      sumItemsNet(revItems, reportCurrent) - sumItemsNet(expItems, reportCurrent),
      sumItemsNet(revItems, reportPrior) - sumItemsNet(expItems, reportPrior),
      { bold: true, topBorder: 'thin', rowsPlus: [dTotRev], rowsMinus: [dTotExp] }
    ));

    if (trItems.some(isItemVisible)) {
      pushSpacer();
      if (trFromItems.some(isItemVisible)) {
        pushStdRow('Financial Assistance/Subsidy from NGAs, LGUs, GOCCs', null, null, {
          indent: 1,
          bold: true,
        });
        if (!isCondensed) {
          trFromItems.filter(isItemVisible).forEach((item) => {
            pushItemRow(item,
              accountLabel(item),
              reportCurrent.values[item.id] || 0,
              reportPrior.values[item.id] || 0,
              { indent: 2 }
            );
          });
        }
        pushStdRow(
          'Total Financial Assistance/Subsidy from NGAs, LGUs, GOCCs',
          sumItemsNet(trFromItems, reportCurrent),
          sumItemsNet(trFromItems, reportPrior),
          { indent: 2, bold: true, topBorder: 'thin', items: trFromItems }
        );
      }

      if (trToItems.some(isItemVisible)) {
        pushSpacer();
        pushStdRow('Less: Financial Assistance/Subsidy to NGAs, LGUs, GOCCs', null, null, {
          indent: 1,
          bold: true,
        });
        if (!isCondensed) {
          trToItems.filter(isItemVisible).forEach((item) => {
            pushItemRow(item,
              accountLabel(item),
              reportCurrent.values[item.id] || 0,
              reportPrior.values[item.id] || 0,
              { indent: 2 }
            );
          });
        }
        pushStdRow(
          'Total Financial Assistance/Subsidy to NGAs, LGUs, GOCCs',
          sumItemsNet(trToItems, reportCurrent),
          sumItemsNet(trToItems, reportPrior),
          { indent: 2, bold: true, topBorder: 'thin', items: trToItems }
        );
      }

      pushSpacer();
      dFinalParts.push(pushStdRow(
        'Net Financial Assistance/Subsidy',
        getNetTransfers(reportCurrent),
        getNetTransfers(reportPrior),
        { indent: 1, bold: true, topBorder: 'thin', items: trFromItems, minusItems: trToItems }
      ));
    }

    if (nonOpItems.some(isItemVisible)) {
      pushSpacer();
      pushStdRow(
        'Other Non-Operating Income',
        isCondensed ? sumItemsNet(nonOpItems, reportCurrent) : null,
        isCondensed ? sumItemsNet(nonOpItems, reportPrior) : null,
        { indent: 1, bold: true }
      );
      if (!isCondensed) {
        groupByKey(nonOpItems, (i) => i.subgroup || i.group).forEach(([sgName, sgItems]) => {
          const vis = sgItems.filter(isItemVisible);
          if (hideZeroRows && vis.length === 0) return;
          pushStdRow(sgName, null, null, { indent: 2, bold: true });
          vis.forEach((item) => {
            pushItemRow(item,
              accountLabel(item),
              reportCurrent.values[item.id] || 0,
              reportPrior.values[item.id] || 0,
              { indent: 3 }
            );
          });
          pushStdRow(`Total ${sgName}`, sumItemsNet(sgItems, reportCurrent), sumItemsNet(sgItems, reportPrior), {
            indent: 3,
            bold: true,
            topBorder: 'thin',
            items: sgItems,
          });
        });
      }
      dFinalParts.push(pushStdRow(
        'Total Non-Operating Income',
        sumItemsNet(nonOpItems, reportCurrent),
        sumItemsNet(nonOpItems, reportPrior),
        { indent: 1, bold: true, topBorder: 'thin', items: nonOpItems }
      ));
    }

    if (lossItems.some(isItemVisible)) {
      pushSpacer();
      lossItems.filter(isItemVisible).forEach((item) => {
        const c = reportCurrent.values[item.id] || 0;
        const p = reportPrior.values[item.id] || 0;
        dFinalParts.push(pushItemRow(item, accountLabel(item), c ? -Math.abs(c) : 0, p ? -Math.abs(p) : 0, {
          indent: 1,
          bold: true,
        }));
      });
    }

    const finalSurplusCurr =
      sumItemsNet(revItems, reportCurrent) -
      sumItemsNet(expItems, reportCurrent) +
      getNetTransfers(reportCurrent) +
      sumItemsNet(nonOpItems, reportCurrent) -
      sumLossAbs(reportCurrent);
    const finalSurplusPrior =
      sumItemsNet(revItems, reportPrior) -
      sumItemsNet(expItems, reportPrior) +
      getNetTransfers(reportPrior) +
      sumItemsNet(nonOpItems, reportPrior) -
      sumLossAbs(reportPrior);

    pushSpacer();
    pushStdRow('SURPLUS/(DEFICIT) FOR THE PERIOD', finalSurplusCurr, finalSurplusPrior, {
      bold: true,
      topBorder: 'thin',
      bottomBorder: 'double',
      rowsPlus: dFinalParts,
    });
    }
  } else if (selectedStatement === 'cash_flows') {
    const cfNetRows: number[] = [];
    if (isCondensed) {
      const condensedCf = buildCondensedCashFlowsStructure(statementLineItems);
      const qCf = searchQuery.toLowerCase().trim();
      const matchesCfSearch = (label: string, items: LineItemDefinition[]) => {
        if (!qCf) return true;
        if (label.toLowerCase().includes(qCf)) return true;
        return items.some(
          (it) =>
            it.name.toLowerCase().includes(qCf) ||
            it.group.toLowerCase().includes(qCf) ||
            (it.subgroup && it.subgroup.toLowerCase().includes(qCf))
        );
      };
      const pushCondensedCfRows = (
        coreRows: CondensedCashFlowRowSpec[],
        extraRows: CondensedCashFlowRowSpec[],
        forceNonZeroOnlyExtras = false
      ): number[] => {
        const made: number[] = [];
        coreRows.forEach((row) => {
          if (!matchesCfSearch(row.label, row.items)) return;
          const currVal = condensedCf.sumItemsNet(row.items, reportCurrent);
          const priorVal = condensedCf.sumItemsNet(row.items, reportPrior);
          if (
            (hideZeroRows || forceNonZeroOnlyExtras) &&
            Math.abs(currVal) < 0.005 &&
            (!showComparative || Math.abs(priorVal) < 0.005)
          ) {
            return;
          }
          made.push(pushStdRow(row.label, currVal, priorVal, { indent: 2, items: row.items }));
        });
        extraRows.forEach((row) => {
          if (!matchesCfSearch(row.label, row.items)) return;
          const currVal = condensedCf.sumItemsNet(row.items, reportCurrent);
          const priorVal = condensedCf.sumItemsNet(row.items, reportPrior);
          if (
            Math.abs(currVal) < 0.005 &&
            (!showComparative || Math.abs(priorVal) < 0.005)
          ) {
            return;
          }
          made.push(pushStdRow(row.label, currVal, priorVal, { indent: 2, items: row.items }));
        });
        return made;
      };
      const netRows: number[] = [];

      // Operating Activities (Annex CC)
      pushStdRow('Cash Flows From Operating Activities', null, null, {
        bold: true,
        minHeight: 22,
      });
      pushStdRow('Cash Inflows', null, null, { indent: 1, bold: true });
      const operatingIn = pushCondensedCfRows(condensedCf.operatingInflowRows, condensedCf.extraOperatingInflowRows);
      const operatingInTot = pushStdRow(
        'Total Cash Inflows',
        cashFlowsSummaryCurrent.operatingInflows,
        cashFlowsSummaryPrior.operatingInflows,
        { indent: 1, bold: true, topBorder: 'thin', rowsPlus: operatingIn }
      );
      pushSpacer();
      pushStdRow('Cash Outflows', null, null, { indent: 1, bold: true });
      const operatingOut = pushCondensedCfRows(condensedCf.operatingOutflowRows, condensedCf.extraOperatingOutflowRows);
      const operatingOutTot = pushStdRow(
        'Total Cash Outflows',
        cashFlowsSummaryCurrent.operatingOutflows,
        cashFlowsSummaryPrior.operatingOutflows,
        { indent: 1, bold: true, topBorder: 'thin', rowsPlus: operatingOut }
      );
      netRows.push(pushStdRow(
        'Net Cash Provided by (Used in) Operating Activities',
        cashFlowsSummaryCurrent.netOperating,
        cashFlowsSummaryPrior.netOperating,
        { bold: true, topBorder: 'thin', bottomBorder: 'thin', rowsPlus: [operatingInTot], rowsMinus: [operatingOutTot] }
      ));

      // Investing Activities (Annex CC)
      pushSpacer();
      pushStdRow('Cash Flows from Investing Activities', null, null, {
        bold: true,
        minHeight: 22,
      });
      pushStdRow('Cash Inflows', null, null, { indent: 1, bold: true });
      const investingIn = pushCondensedCfRows(condensedCf.investingInflowRows, condensedCf.extraInvestingInflowRows);
      const investingInTot = pushStdRow(
        'Total Cash Inflows',
        cashFlowsSummaryCurrent.investingInflows,
        cashFlowsSummaryPrior.investingInflows,
        { indent: 1, bold: true, topBorder: 'thin', rowsPlus: investingIn }
      );
      pushSpacer();
      pushStdRow('Cash Outflows', null, null, { indent: 1, bold: true });
      const investingOut = pushCondensedCfRows(condensedCf.investingOutflowRows, condensedCf.extraInvestingOutflowRows);
      const investingOutTot = pushStdRow(
        'Total Cash Outflows',
        cashFlowsSummaryCurrent.investingOutflows,
        cashFlowsSummaryPrior.investingOutflows,
        { indent: 1, bold: true, topBorder: 'thin', rowsPlus: investingOut }
      );
      netRows.push(pushStdRow(
        'Net Cash Provided by (Used in) Investing Activities',
        cashFlowsSummaryCurrent.netInvesting,
        cashFlowsSummaryPrior.netInvesting,
        { bold: true, topBorder: 'thin', bottomBorder: 'thin', rowsPlus: [investingInTot], rowsMinus: [investingOutTot] }
      ));

      // Financing Activities (Annex CC)
      pushSpacer();
      pushStdRow('Cash Flows from Financing Activities', null, null, {
        bold: true,
        minHeight: 22,
      });
      pushStdRow('Cash Inflows', null, null, { indent: 1, bold: true });
      const finIn = pushCondensedCfRows([], condensedCf.financingInflowRows, true);
      const finInTot = pushStdRow(
        'Total Cash Inflows',
        cashFlowsSummaryCurrent.financingInflows,
        cashFlowsSummaryPrior.financingInflows,
        { indent: 1, bold: true, topBorder: 'thin', rowsPlus: finIn }
      );
      pushSpacer();
      pushStdRow('Cash Outflows', null, null, { indent: 1, bold: true });
      const finOut = pushCondensedCfRows([], condensedCf.financingOutflowRows, true);
      const finOutTot = pushStdRow(
        'Total Cash Outflows',
        cashFlowsSummaryCurrent.financingOutflows,
        cashFlowsSummaryPrior.financingOutflows,
        { indent: 1, bold: true, topBorder: 'thin', rowsPlus: finOut }
      );
      netRows.push(pushStdRow(
        'Cash Provided by (Used in) Financing Activities',
        cashFlowsSummaryCurrent.netFinancing,
        cashFlowsSummaryPrior.netFinancing,
        { bold: true, topBorder: 'thin', bottomBorder: 'thin', rowsPlus: [finInTot], rowsMinus: [finOutTot] }
      ));
      cfNetRows.push(...netRows);
    } else {
      const cfActivities: Array<{
        title: string;
        sectionKey: 'CASH_OPERATING' | 'CASH_INVESTING' | 'CASH_FINANCING';
        netLabel: string;
        getInflow: (s: CashFlowsSummary) => number;
        getOutflow: (s: CashFlowsSummary) => number;
        getNet: (s: CashFlowsSummary) => number;
      }> = [
        {
          title: 'Cash Flows from Operating Activities',
          sectionKey: 'CASH_OPERATING',
          netLabel: 'Net Cash Provided by (Used in) Operating Activities',
          getInflow: (s) => s.operatingInflows,
          getOutflow: (s) => s.operatingOutflows,
          getNet: (s) => s.netOperating,
        },
        {
          title: 'Cash Flows from Investing Activities',
          sectionKey: 'CASH_INVESTING',
          netLabel: 'Net Cash Provided by (Used in) Investing Activities',
          getInflow: (s) => s.investingInflows,
          getOutflow: (s) => s.investingOutflows,
          getNet: (s) => s.netInvesting,
        },
        {
          title: 'Cash Flows from Financing Activities',
          sectionKey: 'CASH_FINANCING',
          netLabel: 'Net Cash Provided by (Used in) Financing Activities',
          getInflow: (s) => s.financingInflows,
          getOutflow: (s) => s.financingOutflows,
          getNet: (s) => s.netFinancing,
        },
      ];

      const groupByGrp = (items: LineItemDefinition[]) => {
        const map = new Map<string, LineItemDefinition[]>();
        items.forEach((it) => {
          const list = map.get(it.group) || [];
          list.push(it);
          map.set(it.group, list);
        });
        return Array.from(map.entries());
      };

      const isDirectLeafGroup = (grp: string, grpItems: LineItemDefinition[]) =>
        grp === 'Financing Cash Inflows' ||
        grp === 'Financing Cash Outflows' ||
        (grpItems.length === 1 &&
          grpItems[0].name === grp &&
          grp !== 'Replenishment of Negotiated MDS Checks (for BTr)');

      cfActivities.forEach((act, actIdx) => {
        const actItems = statementLineItems.filter((i) => i.section === act.sectionKey);
        if (actIdx > 0) pushSpacer();
        pushStdRow(act.title, null, null, { bold: true, minHeight: 22 });
        pushSpacer();
        const sectionItems = statementLineItems.filter((i) => i.section === act.sectionKey);
        const inflowItems = sectionItems.filter((i) => i.subgroup !== 'Cash Outflows');
        const outflowItems = sectionItems.filter((i) => i.subgroup === 'Cash Outflows');

        pushStdRow('Cash Inflows', null, null, { indent: 1, bold: true });
        groupByGrp(inflowItems).forEach(([grp, grpItems]) => {
          const vis = grpItems.filter(isItemVisible);
          if (hideZeroRows && vis.length === 0) return;
          if (grp === 'Financing Cash Inflows') {
            vis.forEach((item) =>
              pushItemRow(item,accountLabel(item), reportCurrent.values[item.id] || 0, reportPrior.values[item.id] || 0, {
                indent: 2,
              })
            );
            return;
          }
          if (isDirectLeafGroup(grp, grpItems)) {
            vis.forEach((item) =>
              pushItemRow(item,accountLabel(item), reportCurrent.values[item.id] || 0, reportPrior.values[item.id] || 0, {
                indent: 2,
              })
            );
            return;
          }
          pushStdRow(grp, null, null, { indent: 2 });
          vis.forEach((item) =>
            pushItemRow(item,accountLabel(item), reportCurrent.values[item.id] || 0, reportPrior.values[item.id] || 0, {
              indent: 3,
            })
          );
          pushSpacer();
        });
        const inTot = pushStdRow(
          'Total Cash Inflows',
          act.getInflow(cashFlowsSummaryCurrent),
          act.getInflow(cashFlowsSummaryPrior),
          { indent: 1, bold: true, topBorder: 'thin', items: actItems.filter((i) => i.subgroup !== 'Cash Outflows') }
        );
        pushSpacer();

        pushStdRow('Cash Outflows', null, null, { indent: 1, bold: true });
        groupByGrp(outflowItems).forEach(([grp, grpItems]) => {
          const vis = grpItems.filter(isItemVisible);
          if (hideZeroRows && vis.length === 0) return;
          if (grp === 'Financing Cash Outflows') {
            vis.forEach((item) =>
              pushItemRow(item,accountLabel(item), reportCurrent.values[item.id] || 0, reportPrior.values[item.id] || 0, {
                indent: 2,
              })
            );
            return;
          }
          if (isDirectLeafGroup(grp, grpItems)) {
            vis.forEach((item) =>
              pushItemRow(item,accountLabel(item), reportCurrent.values[item.id] || 0, reportPrior.values[item.id] || 0, {
                indent: 2,
              })
            );
            return;
          }
          pushStdRow(grp, null, null, { indent: 2 });
          vis.forEach((item) =>
            pushItemRow(item,accountLabel(item), reportCurrent.values[item.id] || 0, reportPrior.values[item.id] || 0, {
              indent: 3,
            })
          );
          pushSpacer();
        });
        const outTot = pushStdRow(
          'Total Cash Outflows',
          act.getOutflow(cashFlowsSummaryCurrent),
          act.getOutflow(cashFlowsSummaryPrior),
          { indent: 1, bold: true, topBorder: 'thin', items: actItems.filter((i) => i.subgroup === 'Cash Outflows') }
        );
        pushSpacer();
        cfNetRows.push(pushStdRow(act.netLabel, act.getNet(cashFlowsSummaryCurrent), act.getNet(cashFlowsSummaryPrior), {
          indent: 1,
          bold: true,
          topBorder: 'thin',
          rowsPlus: [inTot],
          rowsMinus: [outTot],
        }));
      });
    }

    pushSpacer();
    const cfEndParts: number[] = [];
    cfEndParts.push(pushStdRow(
      isCondensed
        ? 'Increase(Decrease) in Cash and Cash Equivalents'
        : 'Increase/(Decrease) in Cash and Cash Equivalents',
      cashFlowsSummaryCurrent.netIncreaseDecrease,
      cashFlowsSummaryPrior.netIncreaseDecrease,
      { bold: true, topBorder: 'thin', rowsPlus: cfNetRows }
    ));
    const hasAnyFx =
      Math.abs(cashFlowsSummaryCurrent.fxEffects) >= 0.005 ||
      (showComparative && Math.abs(cashFlowsSummaryPrior.fxEffects) >= 0.005);
    if (hasAnyFx || !hideZeroRows) {
      cfEndParts.push(pushStdRow(
        'Effects of Exchange Rate Changes on Cash and Cash Equivalents',
        cashFlowsSummaryCurrent.fxEffects,
        cashFlowsSummaryPrior.fxEffects,
        { indent: 1 }
      ));
    }
    cfEndParts.push(pushStdRow(
      'Cash and Cash Equivalents, January 1',
      cashFlowsSummaryCurrent.january1Cash,
      cashFlowsSummaryPrior.january1Cash,
      { bold: true }
    ));
    pushStdRow(
      'CASH AND CASH EQUIVALENTS, DECEMBER 31',
      cashFlowsSummaryCurrent.december31Cash,
      cashFlowsSummaryPrior.december31Cash,
      { bold: true, topBorder: 'thin', bottomBorder: 'double', rowsPlus: cfEndParts }
    );
  } else if (selectedStatement === 'net_assets') {
    pushStdRow('Balance at January 1', netAssetsSummaryCurrent.january1Balance, netAssetsSummaryPrior.january1Balance, {
      bold: true,
      minHeight: 22,
    });
    pushStdRow('Add/(Deduct):', null, null, { indent: 1, bold: true });
    pushStdRow(
      'Changes in Accounting Policy',
      netAssetsSummaryCurrent.changesInAccountingPolicy,
      netAssetsSummaryPrior.changesInAccountingPolicy,
      { indent: 2 }
    );
    pushStdRow(
      'Prior period errors',
      netAssetsSummaryCurrent.priorPeriodErrors,
      netAssetsSummaryPrior.priorPeriodErrors,
      { indent: 2 }
    );
    pushStdRow(
      'Other Adjustments',
      netAssetsSummaryCurrent.otherAdjustments,
      netAssetsSummaryPrior.otherAdjustments,
      { indent: 2 }
    );
    pushStdRow('Restated Balance', netAssetsSummaryCurrent.restatedBalance, netAssetsSummaryPrior.restatedBalance, {
      bold: true,
      topBorder: 'thin',
    });

    pushSpacer();
    pushStdRow('Add/(Deduct):', null, null, { bold: true });
    pushStdRow('Changes in Net Assets/Equity for the Calendar Year', null, null, { bold: true });
    pushStdRow(
      'Surplus/(Deficit) for the Period',
      netAssetsSummaryCurrent.surplusDeficitForPeriod,
      netAssetsSummaryPrior.surplusDeficitForPeriod,
      { indent: 2 }
    );
    pushStdRow(
      'Adjustment of net revenue recognized directly in net assets/equity',
      netAssetsSummaryCurrent.netRevenueAdjustment,
      netAssetsSummaryPrior.netRevenueAdjustment,
      { indent: 2 }
    );
    pushStdRow('Others', netAssetsSummaryCurrent.others, netAssetsSummaryPrior.others, { indent: 2 });

    pushSpacer();
    pushStdRow(
      'BALANCE AT DECEMBER 31',
      netAssetsSummaryCurrent.december31Balance,
      netAssetsSummaryPrior.december31Balance,
      { bold: true, topBorder: 'thin', bottomBorder: 'double' }
    );
  }

  // Turn totals into Excel formulas, so changing an amount in Excel updates every total
  // (and the linked condensed sheet). Each formula is checked against the app's own figure
  // first; if they wouldn't agree, the plain amount stays.
  const colLetter = (c: number) => XLSX_encodeCol(c);
  pendingFormulas.forEach((pf) => {
    const which: ('cur' | 'prior')[] = showComparative ? ['cur', 'prior'] : ['cur'];
    which.forEach((w) => {
      const col = w === 'cur' ? amountCols.cur : amountCols.prior;
      const cell = rows[pf.r]?.[col];
      if (!cell || typeof cell !== 'object' || !cell.isNumber) return;
      const expected = cellNumber(cell);
      if (expected === null) return;
      const terms: { ref: string; sign: number; val: number }[] = [];
      const addItems = (list: LineItemDefinition[] | undefined, sign: number) => {
        (list || []).forEach((it) => {
          const src = link ? link.itemCells : itemCells;
          const at = src.get(it.id);
          if (!at) return;
          const srcCol = link ? (w === 'cur' ? link.amountCols.cur : link.amountCols.prior) : col;
          const val = cellNumber((link ? link.rows : rows)[at.r]?.[srcCol]);
          if (val === null) return;
          const f = w === 'cur' ? at.fCur : at.fPrior;
          terms.push({
            ref: `${link ? `${quoteSheet(link.sheetName)}!` : ''}${colLetter(srcCol)}${at.r + 1}`,
            sign: sign * f,
            val,
          });
        });
      };
      const addRows = (list: number[] | undefined, sign: number) => {
        (list || []).forEach((r) => {
          const val = cellNumber(rows[r]?.[col]);
          if (val === null) return;
          terms.push({ ref: `${colLetter(col)}${r + 1}`, sign, val });
        });
      };
      addItems(pf.plus, 1);
      addItems(pf.minus, -1);
      addRows(pf.rowsPlus, 1);
      addRows(pf.rowsMinus, -1);
      if (terms.length === 0) return;
      const computed = terms.reduce((sum, t) => sum + t.sign * t.val, 0);
      if (Math.abs(computed - expected) > 0.05) return;
      const formula = terms
        .map((t, i) => (t.sign < 0 ? `-${t.ref}` : i === 0 ? t.ref : `+${t.ref}`))
        .join('');
      if (formula.length > 8000) return;
      (cell as ExcelCellSpec).formula = formula;
    });
  });

  const defaultSheetName = getStatementExportName(selectedStatement, isCondensed);

  return {
    sheetName: explicitSheetName || defaultSheetName,
    itemCells,
    amountCols,
    rows,
    columns,
    rowHeights,
    merges,
    orientation: 'portrait',
    showGridLines: false,
    defaultRowHeight: STD_ROW_PT,
    freeze: { row: colHeadIdx + 1, col: 0 },
  };
};

export const getDivisionExportInitial = (
  divisionId?: string,
  divisionName = ''
): string => {
  const id = (divisionId || '').trim().toLowerCase();
  const name = divisionName.trim().toLowerCase();

  // Funds app: "RO-" plus the fund's name without the word Fund (e.g. RO-Regular, RO-RELC)
  if (IS_FUNDS_APP) {
    const fund = divisionName.replace(/\bfunds?\b/gi, '').replace(/[^a-zA-Z0-9]+/g, '');
    return fund ? `RO-${fund.slice(0, 12)}` : 'RO-Fund';
  }

  // Exact default division ID matches first
  if (id === 'ro-vi') return 'RO';
  if (id === 'iloilo-city-div') return 'ILOCT';
  if (id === 'iloilo-div') return 'ILO';
  if (id === 'passi-city-div') return 'PAS';
  if (id === 'aklan-div') return 'AKL';
  if (id === 'antique-div') return 'ATQ';
  if (id === 'capiz-div') return 'CPZ';
  if (id === 'roxas-div') return 'RXS';
  if (id === 'guimaras-div') return 'GUIM';

  // Name-based fallback (check Iloilo City before Iloilo)
  if (name.includes('regional office') || /\bro\s*-?\s*vi\b/.test(name)) return 'RO';
  if (name.includes('iloilo city') || name.includes('iloilo cty') || name.includes('iloil city')) {
    return 'ILOCT';
  }
  if (name.includes('iloilo') || name.includes('iloil')) return 'ILO';
  if (name.includes('passi')) return 'PAS';
  if (name.includes('aklan')) return 'AKL';
  if (name.includes('antique')) return 'ATQ';
  if (name.includes('capiz')) return 'CPZ';
  if (name.includes('roxas')) return 'RXS';
  if (name.includes('guimaras')) return 'GUIM';

  const cleaned = divisionName
    .replace(/\b(schools\s+)?division\s+(of\s+)?/gi, '')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .toUpperCase();
  return cleaned.slice(0, 8) || 'DIV';
};

export const getStatementExportName = (
  selectedStatement: FinancialStatementType,
  isCondensed: boolean
): string => {
  switch (selectedStatement) {
    case 'position':
      return isCondensed ? 'SFPosition-condensed' : 'SFPosition-detailed';
    case 'performance':
      return isCondensed ? 'SFPerformance-condensed' : 'SFPerformance-detailed';
    case 'cash_flows':
      return isCondensed ? 'SCF-condensed' : 'SCF-detailed';
    case 'net_assets':
      return 'SCNAE';
    case 'budget_comparison':
      return 'SCBAA';
  }
};

const buildExportFileName = (
  mode: 'divisional' | 'consolidated',
  baseName: string,
  divisionId?: string,
  divisionName = ''
): string => {
  if (mode === 'consolidated') {
    return `${baseName}.xlsx`;
  }
  const initial = getDivisionExportInitial(divisionId, divisionName);
  return `${initial}-${baseName}.xlsx`;
};

const HAS_CONDENSED_FORM: FinancialStatementType[] = ['position', 'performance', 'cash_flows'];

/** True when the statement is exported with its condensed version as a second sheet. */
export const statementHasCondensedForm = (type: FinancialStatementType): boolean =>
  HAS_CONDENSED_FORM.includes(type);

/**
 * The detailed sheet, then (for statements that have one) the condensed sheet, whose
 * amounts are Excel formulas pointing at the detailed sheet. Changing an amount on the
 * detailed sheet in Excel updates its totals and the condensed sheet too.
 */
const buildDetailedAndCondensedSheets = (
  params: StatementExcelExportParams
): ExportA4SheetSpec[] => {
  const type = params.selectedStatement;
  if (!statementHasCondensedForm(type)) {
    return [buildStatementSheetSpec(params, getStatementExportName(type, false))];
  }
  const detailed = buildStatementSheetSpec(
    { ...params, isCondensed: false },
    getStatementExportName(type, false)
  );
  const condensed = buildStatementSheetSpec(
    { ...params, isCondensed: true },
    getStatementExportName(type, true),
    detailed.itemCells && detailed.amountCols
      ? {
          sheetName: detailed.sheetName,
          rows: detailed.rows,
          itemCells: detailed.itemCells,
          amountCols: detailed.amountCols,
        }
      : undefined
  );
  return [detailed, condensed];
};

const statementFileBaseName = (type: FinancialStatementType): string =>
  getStatementExportName(type, false).replace(/-detailed$/, '');

export const exportStatementToA4Excel = (params: StatementExcelExportParams): void => {
  exportA4ExcelMultiSheetWorkbook({
    fileName: buildExportFileName(
      params.mode,
      statementFileBaseName(params.selectedStatement),
      params.divisionId,
      params.divisionName
    ),
    fontFamily: 'Times New Roman',
    sheets: buildDetailedAndCondensedSheets(params),
  });
};

export type WholeDivisionExcelExportParams = Omit<
  StatementExcelExportParams,
  'selectedStatement' | 'statementLineItems'
>;

export const exportWholeDivisionToA4Excel = (
  params: WholeDivisionExcelExportParams
): void => {
  const statementOrder: FinancialStatementType[] = [
    'position',
    'performance',
    'cash_flows',
    'net_assets',
    'budget_comparison',
  ];

  const sheets: ExportA4SheetSpec[] = statementOrder.flatMap((type) =>
    buildDetailedAndCondensedSheets({
      ...params,
      searchQuery: '',
      selectedStatement: type,
      statementLineItems: params.lineItems.filter(
        (item) => (item.statementType || 'position') === type
      ),
    })
  );

  exportA4ExcelMultiSheetWorkbook({
    fileName: buildExportFileName(
      params.mode,
      'ALL-FS',
      params.divisionId,
      params.divisionName
    ),
    fontFamily: 'Times New Roman',
    sheets,
  });
};
