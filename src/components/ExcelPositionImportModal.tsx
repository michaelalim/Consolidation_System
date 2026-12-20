import { selectOnFocus } from '../utils/selectOnFocus';
import { useLeaveConfirm } from './LeaveConfirm';
import React, { useState, useEffect, useMemo, useCallback, useDeferredValue, useRef } from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
import { budgetDraftHeaderLines } from '../utils/statementHeader';
import { setUnsavedWork } from '../utils/saveStatus';
import * as XLSX from 'xlsx';
import {
  LineItemDefinition,
  FinancialDataStore,
  StatementType,
  Division,
  DivisionAggregationRecord,
} from '../types/fs';
import { INITIAL_DIVISIONS } from '../data/defaultDivisions';
import { AGGREGATED_ACCUMULATED_DEPRECIATION_ID } from '../data/defaultLineItems';
import {
  BUDGET_COMPARISON_ROWS,
  getBudgetComparisonStorageKey,
} from '../data/budgetComparisonLineItems';
import { YEAR_RANGE, getComparativeYear } from '../utils/yearUtils';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { formatBudgetComparisonNumber } from '../utils/budgetComparisonCalculations';
import { calculateCashFlowsSummary } from '../utils/cashFlowCalculations';
import { calculateNetAssetsSummary } from '../utils/netAssetsCalculations';
import { SearchableLineItemSelect } from './SearchableLineItemSelect';
import { useLockedYears } from '../utils/lockedYears';
import { BreakDownDepreciationDialog } from './BreakDownDepreciationDialog';
import {
  DraftStatementPreview,
  DraftAuditColumnMarker,
  DraftAuditFlagKey,
} from './DraftStatementPreview';
import {
  SheetInspectionResult,
  YearImportColumnTarget,
  ExtractedPositionRow,
  DatabaseTargetComparison,
  SheetTopTitleClassification,
  SheetDivisionDetection,
  BudgetComparisonSheetInspection,
  ExtractedBudgetComparisonRow,
  STATEMENT_DISPLAY_NAMES,
  inspectPositionWorksheet,
  extractPositionRowsFromSheet,
  pickBestPositionSheetName,
  classifyWorkbookSheets,
  extractBudgetComparisonFromSheet,
  resolveTargetFiscalYear,
  loadSavedPositionAliases,
  savePositionAlias,
  normalizeAliasKey,
  matchLineItemWithRecommendation,
  compareTargetAgainstDatabase,
  buildDivisionAggregationRecordForTarget,
  buildSheetPreviewSnapshot,
} from '../utils/excelImportPosition';
import {
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Sparkles,
  Check,
  BookmarkCheck,
  Plus,
  Filter,
  Scale,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  ChevronUp,
  SlidersHorizontal,
  FileText,
  ListChecks,
  Database,
  Pencil,
  Trash2,
  Layers,
  Building2,
  ArrowRight,
} from 'lucide-react';

const STATEMENT_TITLE_MAP: Record<StatementType, string> = {
  position: 'Statement of Financial Position',
  performance: 'Statement of Financial Performance',
  cash_flows: 'Statement of Cash Flows',
  net_assets: 'Statement of Changes in Net Assets/Equity',
  budget_comparison: 'Statement of Comparison of Budget and Actual Amounts',
};

const SHORT_STATEMENT_TAB_LABELS: Record<StatementType, string> = {
  position: 'Financial Position',
  performance: 'Financial Performance',
  cash_flows: 'Cash Flows',
  net_assets: 'Net Assets / Equity',
  budget_comparison: 'Budget vs Actual',
};

const ALL_STATEMENT_OPTIONS: StatementType[] = [
  'position',
  'performance',
  'cash_flows',
  'net_assets',
  'budget_comparison',
];

const EMPTY_LINE_ITEMS: LineItemDefinition[] = [];
const EMPTY_MANUAL_TEXT_MAP: Record<string, string> = {};

export interface MultiStatementSaveItem {
  statementType: StatementType;
  year: string;
  entries: { lineItemId: string; amount: number }[];
  aggregationRecords?: DivisionAggregationRecord[];
  budgetNotes?: Record<string, string>;
}

interface SheetImportPlanItem {
  classification: SheetTopTitleClassification;
  targetStatement: StatementType | null;
  included: boolean;
  typoConfirmed: boolean;
}

interface CachedSheetReviewState {
  targetStatement: StatementType;
  inspection: SheetInspectionResult | null;
  yearTargets: YearImportColumnTarget[];
  startRow1Based: number;
  lineItemColOverride: number | 'auto';
  rows: ExtractedPositionRow[];
  rememberAliasMap: Record<string, boolean>;
  acceptedDuplicateItemIds: Record<string, boolean>;
  verifyOnlyOverrides: Record<string, boolean>;
  manualBegCash2024: number | null;
  manualBegNetAssets2024: number | null;
  manualAmountTextByKey: Record<string, string>;
  budgetInspection: BudgetComparisonSheetInspection | null;
  budgetYear: string;
  budgetRows: ExtractedBudgetComparisonRow[];
  budgetManualTextByKey: Record<string, string>;
}

function getEncodableItemsForStatement(
  allLineItems: LineItemDefinition[] | undefined,
  targetStmt: StatementType,
  fallbackStmt: StatementType,
  fallbackEncodableItems: LineItemDefinition[]
): LineItemDefinition[] {
  if (allLineItems && allLineItems.length > 0) {
    const stmtItems = allLineItems.filter(
      (item) => (item.statementType || 'position') === targetStmt
    );
    if (targetStmt === 'cash_flows') {
      return stmtItems.filter(
        (item) => item.id !== 'cf-sum-end-cash' && item.id !== 'cf-sum-net-inc-dec'
      );
    }
    if (targetStmt === 'net_assets') {
      return stmtItems.filter(
        (item) => item.id !== 'na-restated-balance' && item.id !== 'na-end-balance'
      );
    }
    return stmtItems;
  }
  return targetStmt === fallbackStmt ? fallbackEncodableItems : [];
}

function scoreDetectedYearColumn(yc: SheetInspectionResult['detectedYearColumns'][number]): number {
  let score = 0;
  if (!yc.isHidden) score += 10000;
  const combinedHeader = `${yc.groupLabel || ''} ${yc.headerText || ''}`;
  if (/\b(?:total|all\s+funds|consolidated|grand)\b/i.test(combinedHeader)) {
    score += 500;
  }
  if (/\b(?:checking|variance|diff(?:erence)?|remarks|notes?)\b/i.test(combinedHeader)) {
    score -= 500;
  }
  if (typeof yc.nonZeroCount === 'number') {
    score += Math.min(yc.nonZeroCount, 200);
  }
  return score;
}

function formatCandidateColumnLabel(
  col: SheetInspectionResult['candidateColumns'][number]
): string {
  const parts: string[] = [`Col ${col.colLetter}`];
  if (col.headerSample && col.groupLabel && col.groupLabel !== col.headerSample) {
    parts.push(`${col.headerSample} (${col.groupLabel})`);
  } else if (col.headerSample) {
    parts.push(col.headerSample);
  } else if (col.groupLabel) {
    parts.push(col.groupLabel);
  }
  const base = parts.join(' · ');
  return col.isHidden ? `${base} [Hidden]` : base;
}

function buildInitialSheetParams(
  result: SheetInspectionResult,
  selectedYear: string
): {
  yearTargets: YearImportColumnTarget[];
  startRow1Based: number;
  openColSettings: boolean;
} {
  if (result.detectedYearColumns.length > 0) {
    const comparativeYr = getComparativeYear(selectedYear);
    const bestByYear = new Map<
      string,
      {
        yc: SheetInspectionResult['detectedYearColumns'][number];
        targetYear: string;
        priority: number;
      }
    >();

    result.detectedYearColumns.forEach((yc) => {
      const targetYear = resolveTargetFiscalYear(yc.year, selectedYear);
      const priority = scoreDetectedYearColumn(yc);
      const existing = bestByYear.get(targetYear);
      if (!existing || priority > existing.priority) {
        bestByYear.set(targetYear, { yc, targetYear, priority });
      }
    });

    const selectedPrimary = Array.from(bestByYear.values())
      .sort((a, b) => {
        const rankA = a.targetYear === selectedYear ? 2 : a.targetYear === comparativeYr ? 1 : 0;
        const rankB = b.targetYear === selectedYear ? 2 : b.targetYear === comparativeYr ? 1 : 0;
        if (rankA !== rankB) return rankB - rankA;
        return Number(b.targetYear) - Number(a.targetYear);
      })
      .slice(0, 2);

    const targets: YearImportColumnTarget[] = selectedPrimary.map(({ yc, targetYear }, idx) => ({
      id: `col-${yc.colIndex}-${idx}`,
      colIndex: yc.colIndex,
      colLetter: yc.colLetter,
      targetYear,
      headerText: yc.groupLabel ? `${yc.groupLabel} · ${yc.headerText}` : yc.headerText,
      enabled: true,
    }));
    return {
      yearTargets: targets,
      startRow1Based: result.headerRowIndex + 2,
      openColSettings: false,
    };
  }
  const fallbackNumCol =
    result.candidateColumns.find((c) => !c.isHidden && c.colIndex >= 1 && c.hasNumbers) ||
    result.candidateColumns.find((c) => !c.isHidden && c.colIndex >= 1) ||
    result.candidateColumns.find((c) => c.colIndex >= 1 && c.hasNumbers) ||
    result.candidateColumns[1] ||
    result.candidateColumns[0];

  return {
    yearTargets: fallbackNumCol
      ? [
          {
            id: `col-${fallbackNumCol.colIndex}-0`,
            colIndex: fallbackNumCol.colIndex,
            colLetter: fallbackNumCol.colLetter,
            targetYear: selectedYear,
            headerText: fallbackNumCol.headerSample || `Column ${fallbackNumCol.colLetter}`,
            enabled: true,
          },
        ]
      : [],
    startRow1Based: 1,
    openColSettings: true,
  };
}

function buildExtractionSig(
  sheetName: string,
  stmt: StatementType,
  yearTargets: YearImportColumnTarget[],
  startRow1Based: number,
  lineItemColOverride: number | 'auto',
  encodableItemsCount: number,
  savedAliases: Record<string, string>
): string {
  const targetsSig = yearTargets
    .map((t) => `${t.id}:${t.colIndex}:${t.targetYear}:${t.enabled ? 1 : 0}`)
    .join('|');
  const aliasSig = Object.keys(savedAliases).length;
  return `${sheetName}::${stmt}::${targetsSig}::${startRow1Based}::${lineItemColOverride}::${encodableItemsCount}::${aliasSig}`;
}

const formatItemPlacementPath = (item: LineItemDefinition): string => {
  const parts = [item.subsection, item.group, item.subgroup]
    .filter((part): part is string => Boolean(part))
    .filter((part, idx, arr) => idx === 0 || part.toLowerCase() !== arr[idx - 1]?.toLowerCase());
  return parts.join(' → ');
};

function normalizeExtractedBudgetRows(
  extracted: ExtractedBudgetComparisonRow[]
): ExtractedBudgetComparisonRow[] {
  const byOfficialId = new Map<string, ExtractedBudgetComparisonRow[]>();
  const unmatchedRows: ExtractedBudgetComparisonRow[] = [];

  extracted.forEach((r) => {
    if (r.isSummaryRow) return;
    if (r.included && r.selectedRowId) {
      const list = byOfficialId.get(r.selectedRowId) || [];
      list.push(r);
      byOfficialId.set(r.selectedRowId, list);
    } else if (r.original !== null || r.final !== null || r.actual !== null) {
      unmatchedRows.push({ ...r, included: false, selectedRowId: '' });
    }
  });

  const canonicalRows: ExtractedBudgetComparisonRow[] = BUDGET_COMPARISON_ROWS.map((def) => {
    const matched = byOfficialId.get(def.id) || [];
    const sumCol = (col: 'original' | 'final' | 'actual'): number | null => {
      const vals = matched
        .map((m) => m[col])
        .filter((v): v is number => v !== null && v !== undefined);
      if (vals.length === 0) return null;
      return Math.round(vals.reduce((s, v) => s + v, 0) * 100) / 100;
    };
    const uniqueNotes = Array.from(
      new Set(matched.map((m) => m.note.trim()).filter(Boolean))
    );

    return {
      rowId: def.id,
      excelRowNumber: matched[0]?.excelRowNumber || 0,
      rawName: def.name,
      sectionHint: def.group,
      note: uniqueNotes.join(', '),
      original: sumCol('original'),
      final: sumCol('final'),
      actual: sumCol('actual'),
      included: true,
      selectedRowId: def.id,
      confidence: matched.length > 0 ? Math.max(...matched.map((m) => m.confidence)) : 100,
      isSummaryRow: false,
    };
  });

  return [...canonicalRows, ...unmatchedRows];
}

interface DbComparisonTargetEntry {
  target: YearImportColumnTarget;
  comparison: DatabaseTargetComparison;
  isPriorComparativeYear: boolean;
  isVerifyOnly: boolean;
  overrideKey: string;
}

const EMPTY_DB_COMPARISON_MAP: Record<string, DbComparisonTargetEntry> = {};

interface ImportReviewRowProps {
  row: ExtractedPositionRow;
  gridCols: string;
  statementType: StatementType;
  encodableItems: LineItemDefinition[];
  enabledTargets: YearImportColumnTarget[];
  selectedDef: LineItemDefinition | undefined;
  isDup: boolean;
  dupInfo: { groupNumber: number; peers: ExtractedPositionRow[] } | undefined;
  isAcceptedDup: boolean;
  acceptedDupInfo: { groupNumber: number; peers: ExtractedPositionRow[] } | undefined;
  hasMultipleDupGroups: boolean;
  isPulsed: boolean;
  isDropdownOpen: boolean;
  rememberAlias: boolean;
  isExpandedAgg: boolean;
  showCompareDupButton: boolean;
  sameNameVariants: LineItemDefinition[];
  dbComparisonByTargetId: Record<string, DbComparisonTargetEntry>;
  manualAmountTextByKey: Record<string, string>;
  onToggleInclude: (rowId: string) => void;
  onRemoveManualRow: (rowId: string) => void;
  onUpdateManualRowName: (rowId: string, value: string) => void;
  onUpdateManualRowAmount: (rowId: string, targetId: string, rawInput: string) => void;
  onBlurManualRowAmount: (rowId: string, targetId: string) => void;
  onResetRowAmount: (rowId: string, targetId: string) => void;
  onSelectLineItem: (rowId: string, lineItemId: string) => void;
  onDropdownOpenChange: (rowId: string, open: boolean) => void;
  onToggleRememberAlias: (rowId: string, checked: boolean) => void;
  onToggleExpandAgg: (rowId: string) => void;
  onJumpToRow: (targetRowId: string) => void;
  onShowDuplicatesFilter: () => void;
  onAcceptDuplicateGroup: (lineItemId: string) => void;
  onUnacceptDuplicateGroup: (lineItemId: string) => void;
}

const ImportReviewRow = React.memo<ImportReviewRowProps>(({
  row,
  gridCols,
  statementType,
  encodableItems,
  enabledTargets,
  selectedDef,
  isDup,
  dupInfo,
  isAcceptedDup,
  acceptedDupInfo,
  hasMultipleDupGroups,
  isPulsed,
  isDropdownOpen,
  rememberAlias,
  isExpandedAgg,
  showCompareDupButton,
  sameNameVariants,
  dbComparisonByTargetId,
  manualAmountTextByKey,
  onToggleInclude,
  onRemoveManualRow,
  onUpdateManualRowName,
  onUpdateManualRowAmount,
  onBlurManualRowAmount,
  onResetRowAmount,
  onSelectLineItem,
  onDropdownOpenChange,
  onToggleRememberAlias,
  onToggleExpandAgg,
  onJumpToRow,
  onShowDuplicatesFilter,
  onAcceptDuplicateGroup,
  onUnacceptDuplicateGroup,
}) => {
  const isManualRow = row.rowId.startsWith('manual-row-');
  const matchType = row.userModified ? 'exact' : row.recommendation.matchType;
  const labelDiffersFromOfficial =
    !isManualRow &&
    Boolean(selectedDef) &&
    normalizeAliasKey(row.rawName) !== normalizeAliasKey(selectedDef!.name);

  return (
    <div
      id={`import-row-${row.rowId}`}
      className={`px-4 py-3 grid gap-4 items-start transition-colors scroll-mt-24 ${
        !isDropdownOpen ? '[content-visibility:auto] [contain-intrinsic-size:auto_116px]' : ''
      } ${
        !row.included
          ? 'opacity-60 bg-th-subtle/50'
          : isDup
          ? 'bg-amber-500/12 dark:bg-amber-500/15 hover:bg-amber-500/18 dark:hover:bg-amber-500/20'
          : isAcceptedDup
          ? 'bg-emerald-500/8 dark:bg-emerald-500/10 hover:bg-emerald-500/12 dark:hover:bg-emerald-500/15'
          : isManualRow
          ? 'bg-sky-500/5 hover:bg-sky-500/10'
          : 'hover:bg-th-subtle/40'
      } ${isPulsed ? 'ring-2 ring-inset ring-amber-400 bg-amber-500/25' : ''} ${
        isDropdownOpen ? 'relative z-40' : 'relative z-auto'
      }`}
      style={{ gridTemplateColumns: gridCols }}
    >
      {/* Large Senior-Friendly Include / Skip Toggle Button */}
      <div className="flex flex-col items-stretch gap-1.5 pt-0.5">
        <label
          className={`inline-flex items-center justify-center gap-2 px-3 py-1.5 min-h-[38px] w-full rounded-lg border text-sm font-bold cursor-pointer select-none transition-colors ${
            !row.included
              ? 'bg-th-surface border-th-border text-th-muted hover:border-th-border-strong'
              : isDup
              ? 'bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-100 hover:bg-amber-500/25'
              : isAcceptedDup
              ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-900 dark:text-emerald-100 hover:bg-emerald-500/20'
              : 'bg-th-subtle border-th-border-strong text-th-text hover:bg-th-subtle-hover'
          }`}
        >
          <input
            type="checkbox"
            checked={row.included}
            onChange={() => onToggleInclude(row.rowId)}
            className="w-4 h-4 cursor-pointer accent-th-accent shrink-0"
            aria-label={
              isManualRow
                ? 'Include manual line'
                : `Include row ${row.excelRowNumber}`
            }
          />
          <span>{row.included ? 'Include' : 'Skip'}</span>
        </label>
        {isManualRow && (
          <button
            type="button"
            onClick={() => onRemoveManualRow(row.rowId)}
            className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 cursor-pointer transition-colors"
            title="Remove this manually added line"
          >
            <Trash2 className="w-3 h-3 shrink-0" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {/* Raw Excel text & clean metadata (or editable label for manual rows) */}
      <div className="min-w-0 pt-0.5 space-y-1">
        {isManualRow ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={row.rawName}
                onChange={(e) => onUpdateManualRowName(row.rowId, e.target.value)}
                placeholder="Optional description (auto-fills from account)"
                className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm sm:text-base font-bold text-th-text focus:outline-none focus:ring-2 focus:ring-th-accent"
              />
              {isAcceptedDup && (
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  Accepted Duplicate · Aggregated
                </span>
              )}
            </div>
            <div className="text-xs text-sky-800 dark:text-sky-300 font-semibold">
              Manual entry
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-sm sm:text-base font-bold break-words leading-snug ${
                  row.included &&
                  (row.isLumpedDepreciation ||
                    row.selectedLineItemId === AGGREGATED_ACCUMULATED_DEPRECIATION_ID)
                    ? 'text-red-700 dark:text-red-400'
                    : isDup
                    ? 'text-amber-950 dark:text-amber-100'
                    : 'text-th-text'
                }`}
              >
                {row.rawName}
              </span>
              {isAcceptedDup && (
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  Aggregated duplicate
                </span>
              )}
            </div>
            <div className="text-xs text-th-muted font-medium flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>Row {row.excelRowNumber}</span>
              {row.sourceColLetter && row.sourceColLetter !== '?' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Col {row.sourceColLetter}</span>
                </>
              )}
              {row.accountCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-th-text">
                    {row.accountCode}
                  </span>
                </>
              )}
            </div>
          </>
        )}

        {!row.included && row.isSummaryRow && row.summaryReason && (
          <div className="text-xs font-medium text-th-muted">
            Auto-skipped: {row.summaryReason}
          </div>
        )}

        {/* Clear plain-language match status (no pill sandwiches) */}
        {row.included && !row.selectedLineItemId && (
          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Select official account</span>
          </div>
        )}
        {row.included &&
          (row.isLumpedDepreciation ||
            row.selectedLineItemId === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) && (
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-red-700 dark:text-red-400">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                Aggregated depreciation — excluded from Consolidated FS
              </span>
            </div>
          )}
        {row.included &&
          !(
            row.isLumpedDepreciation ||
            row.selectedLineItemId === AGGREGATED_ACCUMULATED_DEPRECIATION_ID
          ) &&
          row.selectedLineItemId &&
          matchType === 'suggested' && (
          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Check this match</span>
          </div>
        )}
        {row.included &&
          !(
            row.isLumpedDepreciation ||
            row.selectedLineItemId === AGGREGATED_ACCUMULATED_DEPRECIATION_ID
          ) &&
          row.selectedLineItemId &&
          matchType === 'alias' && (
          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Saved match</span>
          </div>
        )}
        {row.included &&
          !isManualRow &&
          !(
            row.isLumpedDepreciation ||
            row.selectedLineItemId === AGGREGATED_ACCUMULATED_DEPRECIATION_ID
          ) &&
          row.selectedLineItemId &&
          !isDup &&
          (matchType === 'exact' || matchType === 'normalized') && (
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Matched</span>
            </div>
          )}
        {row.included && isManualRow && row.selectedLineItemId && (
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
            <Check className="w-4 h-4 shrink-0" />
            <span>Ready to save</span>
          </div>
        )}
        {row.included &&
          statementType === 'cash_flows' &&
          row.selectedLineItemId === 'cf-sum-beg-cash' && (
            <div className="text-xs sm:text-sm font-semibold text-sky-800 dark:text-sky-300">
              FY 2024 beginning balance will be saved (FY 2025+ auto-computes from prior Dec 31).
            </div>
          )}
        {row.included && row.aggregationNote && (
          <div className="rounded-lg bg-sky-500/10 border border-sky-500/30 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-sky-900 dark:text-sky-200 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{row.aggregationNote}</span>
              {row.aggregationBreakdown && (
                <button
                  type="button"
                  onClick={() => onToggleExpandAgg(row.rowId)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-950 dark:text-sky-100 text-xs font-bold cursor-pointer shrink-0 transition-colors"
                >
                  {isExpandedAgg ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Hide Breakdown</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>
                        View Breakdown ({row.aggregationBreakdown.children.length} sub-items)
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
            {isExpandedAgg && row.aggregationBreakdown && (
              <div className="mt-1.5 pt-1.5 border-t border-sky-500/25 space-y-1 text-xs font-medium">
                {!row.aggregationBreakdown.isParentless && (
                  <div className="flex items-center justify-between gap-2 text-sky-950 dark:text-sky-100">
                    <span className="truncate">
                      {row.aggregationBreakdown.parentRawName} (Original parent)
                    </span>
                    <span className="font-mono font-bold tabular-nums shrink-0">
                      {enabledTargets
                        .map((t) => {
                          const v =
                            row.aggregationBreakdown!.parentOwnAmountsByTargetId[
                              t.id
                            ];
                          return `FY ${t.targetYear}: ₱${formatAccounting(v ?? 0)}`;
                        })
                        .join(' · ')}
                    </span>
                  </div>
                )}
                {row.aggregationBreakdown.children.map((ch, cIdx) => (
                  <div
                    key={`${row.rowId}-ch-${cIdx}`}
                    className="flex items-center justify-between gap-2 text-sky-900/90 dark:text-sky-200/90 pl-2"
                  >
                    <span className="truncate">
                      {ch.excelRowNumber ? `Row ${ch.excelRowNumber}: ` : ''}
                      {ch.cleanedName || ch.rawName}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {enabledTargets
                        .map((t) => {
                          const v = ch.amountsByTargetId[t.id];
                          return `FY ${t.targetYear}: ₱${formatAccounting(v ?? 0)}`;
                        })
                        .join(' · ')}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-sky-500/25 font-bold text-sky-950 dark:text-sky-100">
                  <span>Resolved Total</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {enabledTargets
                      .map((t) => {
                        const v = row.amountsByTargetId[t.id];
                        return `FY ${t.targetYear}: ₱${formatAccounting(v ?? 0)}`;
                      })
                      .join(' · ')}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
        {isDup && dupInfo && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Same account as{' '}
              {dupInfo.peers.map((peer, idx) => (
                <React.Fragment key={peer.rowId}>
                  {idx > 0 && ', '}
                  <button
                    type="button"
                    onClick={() => onJumpToRow(peer.rowId)}
                    className="underline decoration-amber-500/70 underline-offset-2 hover:text-th-text cursor-pointer font-bold"
                  >
                    {peer.rowId.startsWith('manual-row-') ? 'an added line' : `Row ${peer.excelRowNumber}`}
                  </button>
                </React.Fragment>
              ))}
            </span>
          </div>
        )}
        {isAcceptedDup && acceptedDupInfo && (
          <div className="rounded-lg bg-emerald-500/12 border border-emerald-500/35 px-2.5 py-2 text-xs sm:text-sm font-semibold text-emerald-950 dark:text-emerald-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                <strong>Note:</strong> Aggregated because duplicate entries were accepted (combined with{' '}
                {acceptedDupInfo.peers.map((peer, idx) => (
                  <React.Fragment key={peer.rowId}>
                    {idx > 0 && ', '}
                    <button
                      type="button"
                      onClick={() => onJumpToRow(peer.rowId)}
                      className="underline decoration-emerald-500/70 underline-offset-2 hover:text-emerald-700 dark:hover:text-emerald-200 cursor-pointer font-bold"
                    >
                      {peer.rowId.startsWith('manual-row-')
                        ? 'Manual Line'
                        : `Excel Row ${peer.excelRowNumber}${
                            peer.sourceColLetter && peer.sourceColLetter !== '?'
                              ? ` (${peer.sourceColLetter})`
                              : ''
                          }`}
                    </button>
                  </React.Fragment>
                ))}
                ). Combined:{' '}
                <span className="font-mono tabular-nums font-bold">
                  {enabledTargets
                    .map((t) => {
                      const combined =
                        (row.amountsByTargetId[t.id] ?? 0) +
                        acceptedDupInfo.peers.reduce(
                          (s, p) => s + (p.amountsByTargetId[t.id] ?? 0),
                          0
                        );
                      return `FY ${t.targetYear}: ₱${formatAccounting(combined)}`;
                    })
                    .join(' · ')}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onUnacceptDuplicateGroup(row.selectedLineItemId)}
              className="text-xs px-2 py-1 rounded-lg bg-th-surface hover:bg-th-subtle border border-emerald-500/40 text-emerald-900 dark:text-emerald-200 font-bold cursor-pointer transition-colors shrink-0"
              title="Reopen duplicate warning for this account"
            >
              Undo Accept
            </button>
          </div>
        )}
      </div>

      {/* Official Line Item Selector + Alternative Recommendation Chips */}
      <div className="min-w-0 space-y-2 pt-0.5">
        <SearchableLineItemSelect
          lineItems={encodableItems}
          selectedItemId={row.selectedLineItemId}
          rawText={selectedDef ? selectedDef.name : ''}
          isInvalid={row.included && !row.isSummaryRow && !row.selectedLineItemId}
          isDuplicate={isDup}
          onSelectItem={(itemId) => onSelectLineItem(row.rowId, itemId)}
          onOpenStateChange={(open) => onDropdownOpenChange(row.rowId, open)}
          placement="auto"
          usePortal
          compact
          placeholder="Click or type to choose official account..."
        />

        {/* Explicit placement option when multiple official line items share the same name (e.g. Miscellaneous Income) */}
        {row.included && !row.isSummaryRow && sameNameVariants.length > 1 && (
          <div className="rounded-xl bg-th-subtle/80 border border-th-border-strong p-2.5 space-y-1.5">
            <div className="text-xs font-bold text-th-text flex items-center justify-between gap-2">
              <span>
                Choose which &quot;{selectedDef?.name || sameNameVariants[0].name}&quot; line item to add to:
              </span>
              <span className="text-[11px] font-semibold text-th-muted shrink-0">
                {sameNameVariants.length} placements
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {sameNameVariants.map((variant, vIdx) => {
                const isChosen = row.selectedLineItemId === variant.id;
                const placementPath = formatItemPlacementPath(variant);
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => onSelectLineItem(row.rowId, variant.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isChosen
                        ? 'bg-th-accent/15 border-th-accent text-th-text font-bold ring-1 ring-th-accent/30'
                        : 'bg-th-surface border-th-border hover:border-th-border-strong text-th-muted hover:text-th-text'
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-bold text-th-text mr-1.5">
                        Option {vIdx + 1}
                        {variant.section === 'NON_OPERATING' ? ' (Default)' : ''}:
                      </span>
                      <span>{placementPath}</span>
                      <span className="text-th-muted"> → {variant.name}</span>
                    </span>
                    {isChosen ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-th-accent-text shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        Selected
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-th-muted shrink-0">
                        Choose
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick recommendation buttons for unmatched rows */}
        {row.included &&
          !row.isSummaryRow &&
          !row.selectedLineItemId &&
          row.recommendation.alternatives.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-th-muted font-bold">Quick Suggestions:</span>
              {row.recommendation.alternatives.map((alt) => (
                <button
                  key={alt.item.id}
                  type="button"
                  title={`${alt.item.name} (${alt.item.subsection} › ${alt.item.group}${
                    alt.item.subgroup ? ` › ${alt.item.subgroup}` : ''
                  })`}
                  onClick={() => onSelectLineItem(row.rowId, alt.item.id)}
                  className="px-3 py-1.5 min-h-[38px] rounded-xl bg-th-subtle hover:bg-th-subtle-hover border-2 border-th-border-strong text-th-text font-bold cursor-pointer text-left"
                >
                  {alt.item.name} ({alt.confidence}%)
                </button>
              ))}
            </div>
          )}

        {/* Option to remember spelling/alias for future uploads */}
        {row.included &&
          !row.isSummaryRow &&
          row.selectedLineItemId &&
          labelDiffersFromOfficial &&
          matchType !== 'alias' && (
            <label className="inline-flex items-center gap-2.5 py-1 text-sm font-semibold text-th-muted hover:text-th-text cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberAlias}
                onChange={(e) => onToggleRememberAlias(row.rowId, e.target.checked)}
                className="w-4 h-4 accent-th-accent cursor-pointer shrink-0"
              />
              <span>Remember &quot;{row.rawName}&quot; for future uploads</span>
            </label>
          )}
      </div>

      {/* Year Amounts */}
      {enabledTargets.map((target) => {
        const val = row.amountsByTargetId[target.id];
        const dbEntry = dbComparisonByTargetId[target.id];
        const rowDbDiff =
          row.included && row.selectedLineItemId && dbEntry?.comparison.hasExistingData
            ? dbEntry.comparison.diffByLineItemId[row.selectedLineItemId]
            : undefined;
        const isZeroVal = val !== null && val !== undefined && Math.abs(val) < 0.005;
        const cellKey = `${row.rowId}::${target.id}`;
        const manualRawText =
          manualAmountTextByKey[cellKey] ??
          (val !== null && val !== undefined && Math.abs(val) >= 0.005
            ? formatAccounting(val)
            : '');
        return (
          <div
            key={target.id}
            className="min-w-0 text-right pt-1 space-y-0.5"
          >
            {(() => {
              const original = row.originalAmountsByTargetId?.[target.id];
              const hasOriginal = row.originalAmountsByTargetId !== undefined && target.id in (row.originalAmountsByTargetId || {});
              const isChanged =
                hasOriginal && Math.abs((original ?? 0) - (val ?? 0)) >= 0.005;
              return (
                <>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={manualRawText}
                    onChange={(e) => onUpdateManualRowAmount(row.rowId, target.id, e.target.value)}
                    onBlur={() => onBlurManualRowAmount(row.rowId, target.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    placeholder="0.00"
                    title="Click to change this amount"
                    aria-label={`FY ${target.targetYear} amount for ${row.rawName || 'this row'}`}
                    className={`w-full px-2.5 py-1.5 text-right font-mono text-base font-bold tabular-nums rounded-xl border-2 transition-colors focus:outline-none focus:border-th-accent focus:bg-th-input ${
                      isChanged
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-th-text'
                        : isManualRow
                        ? 'bg-th-input border-th-border-strong text-th-text'
                        : `bg-transparent border-dashed border-th-border hover:border-th-border-strong hover:bg-th-input ${
                            val === null || val === undefined || isZeroVal ? 'text-th-muted' : 'text-th-text'
                          }`
                    }`}
                  />
                  {isChanged && (
                    <div className="flex items-center justify-end gap-2 text-xs text-amber-800 dark:text-amber-300 whitespace-nowrap">
                      <span className="font-mono tabular-nums">
                        Excel: {original !== null && original !== undefined ? formatAccounting(original) : '—'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onResetRowAmount(row.rowId, target.id)}
                        className="font-bold underline underline-offset-2 hover:text-th-text cursor-pointer"
                      >
                        Undo
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
            {rowDbDiff && (
              <div className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300 tabular-nums whitespace-nowrap">
                DB: ₱{formatAccounting(rowDbDiff.databaseAmount)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});

ImportReviewRow.displayName = 'ImportReviewRow';

interface ExcelPositionImportModalProps {
  isOpen: boolean;
  statementType?: StatementType;
  workbook: XLSX.WorkBook | null;
  fileName: string;
  divisions?: Division[];
  divisionId: string;
  divisionName: string;
  selectedYear: string;
  dataStore: FinancialDataStore;
  encodableItems: LineItemDefinition[];
  allLineItems?: LineItemDefinition[];
  /** Adds an account right away; returns its id (used by "Break down into PPE accounts"). */
  onAddLineItem?: (item: Omit<LineItemDefinition, 'id' | 'order'>, afterId?: string) => string;
  onClose: () => void;
  onStageToBatch: (
    targetYear: string,
    entries: {
      lineItemId: string;
      rawText: string;
      amount: string;
      aggregationRecord?: DivisionAggregationRecord;
    }[],
    targetStatement?: StatementType,
    targetDivisionId?: string
  ) => void;
  onSaveYearsDirectly: (
    savesByYear: {
      year: string;
      entries: { lineItemId: string; amount: number }[];
      aggregationRecords?: DivisionAggregationRecord[];
    }[],
    unmatchedToStage?: { lineItemId: string; rawText: string; amount: string }[],
    targetStatement?: StatementType,
    targetDivisionId?: string
  ) => void;
  onSaveMultiStatementWorkbook?: (
    items: MultiStatementSaveItem[],
    unmatchedByStatement?: Partial<
      Record<StatementType, { lineItemId: string; rawText: string; amount: string }[]>
    >,
    targetDivisionId?: string
  ) => void;
}

export const ExcelPositionImportModal: React.FC<ExcelPositionImportModalProps> = ({
  isOpen,
  statementType = 'position',
  workbook,
  fileName,
  divisions,
  divisionId,
  divisionName,
  selectedYear,
  dataStore,
  encodableItems,
  allLineItems,
  onAddLineItem,
  onClose,
  onStageToBatch,
  onSaveYearsDirectly,
  onSaveMultiStatementWorkbook,
}) => {
  // While a file is open here and not saved, the top bar says so
  useEffect(() => {
    setUnsavedWork('upload', isOpen && workbook ? 1 : 0);
    return () => setUnsavedWork('upload', 0);
  }, [isOpen, workbook]);
  const availableDivisions = useMemo(
    () => (divisions && divisions.length > 0 ? divisions : INITIAL_DIVISIONS),
    [divisions]
  );
  const [targetDivisionId, setTargetDivisionId] = useState<string>(divisionId);
  const [detectedWorkbookDivision, setDetectedWorkbookDivision] =
    useState<SheetDivisionDetection | null>(null);
  const [isDivisionConfirmed, setIsDivisionConfirmed] = useState<boolean>(true);
  const [pendingSaveConfirmAction, setPendingSaveConfirmAction] = useState<
    | null
    | { type: 'save_all' }
    | { type: 'stage_target'; target: YearImportColumnTarget }
  >(null);
  const [sheetPlans, setSheetPlans] = useState<SheetImportPlanItem[]>([]);
  const [isSheetPlanTableOpen, setIsSheetPlanTableOpen] = useState<boolean>(true);
  const [selectedSheetName, setSelectedSheetName] = useState<string>('');
  const [inspection, setInspection] = useState<SheetInspectionResult | null>(null);
  const [yearTargets, setYearTargets] = useState<YearImportColumnTarget[]>([]);
  const [startRow1Based, setStartRow1Based] = useState<number>(2);
  const [lineItemColOverride, setLineItemColOverride] = useState<number | 'auto'>('auto');
  const [savedAliases, setSavedAliases] = useState<Record<string, string>>(() =>
    loadSavedPositionAliases(statementType)
  );
  const [rows, setRows] = useState<ExtractedPositionRow[]>([]);
  // Close or Cancel while a file is being reviewed (not yet saved) asks first
  const leave = useLeaveConfirm(
    !IS_FUNDS_APP && rows.length > 0,
    onClose,
    'This file is not saved yet. Your checks and changes in this review will be lost.'
  );
  const [rememberAliasMap, setRememberAliasMap] = useState<Record<string, boolean>>({});
  const [filterMode, setFilterMode] = useState<'all' | 'attention' | 'duplicates' | 'matched' | 'skipped'>('all');
  const [rowSearchQuery, setRowSearchQuery] = useState<string>('');
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState<boolean>(false);
  const [showAllPreviewRows, setShowAllPreviewRows] = useState<boolean>(false);
  const [activeAuditScrollTarget, setActiveAuditScrollTarget] = useState<{
    anchorId: string;
    nonce: number;
  } | null>(null);
  const [activeDiscrepancyId, setActiveDiscrepancyId] = useState<string | null>(null);
  // The Excel sheet panel beside the review window can be folded to a thin tab
  const [isSheetPanelCollapsed, setIsSheetPanelCollapsed] = useState(false);
  const [activeDropdownRowId, setActiveDropdownRowId] = useState<string | null>(null);
  const [pendingDupPeersByRowId, setPendingDupPeersByRowId] = useState<Record<string, string[]>>({});
  const [acceptedDuplicateItemIds, setAcceptedDuplicateItemIds] = useState<Record<string, boolean>>({});
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);
  const [isLumpedDepPromptOpen, setIsLumpedDepPromptOpen] = useState<boolean>(false);
  const [dismissedLumpedKey, setDismissedLumpedKey] = useState<string>('');
  const [step3ViewMode, setStep3ViewMode] = useState<'accounts' | 'draft'>('draft');
  const [verifyOnlyOverrides, setVerifyOnlyOverrides] = useState<Record<string, boolean>>({});
  const [collapsedDiffTargets, setCollapsedDiffTargets] = useState<Record<string, boolean>>({});
  const [isDbCheckOpen, setIsDbCheckOpen] = useState<boolean>(false);
  const [isSummaryTotalsOpen, setIsSummaryTotalsOpen] = useState<boolean>(false);
  const [isChecksCollapsed, setIsChecksCollapsed] = useState<boolean>(false);
  // Finished (locked) years are only compared, never saved over
  const lockedYears = useLockedYears();
  const [expandedAggRowIds, setExpandedAggRowIds] = useState<Record<string, boolean>>({});
  const [manualBegCash2024, setManualBegCash2024] = useState<number | null>(null);
  const [isEditingModalBegCash2024, setIsEditingModalBegCash2024] = useState<boolean>(false);
  const [modalBegCash2024Input, setModalBegCash2024Input] = useState<string>('');
  const [manualBegNetAssets2024, setManualBegNetAssets2024] = useState<number | null>(null);
  const [isEditingModalBegNa2024, setIsEditingModalBegNa2024] = useState<boolean>(false);
  const [modalBegNa2024Input, setModalBegNa2024Input] = useState<string>('');
  const [manualAmountTextByKey, setManualAmountTextByKey] = useState<Record<string, string>>({});
  const [budgetInspection, setBudgetInspection] = useState<BudgetComparisonSheetInspection | null>(null);
  const [budgetYear, setBudgetYear] = useState<string>(selectedYear);
  const [budgetRows, setBudgetRows] = useState<ExtractedBudgetComparisonRow[]>([]);
  const [budgetManualTextByKey, setBudgetManualTextByKey] = useState<Record<string, string>>({});
  const [inspectedTarget, setInspectedTarget] = useState<{
    workbook: XLSX.WorkBook;
    sheetName: string;
    statementType: StatementType;
  } | null>(null);

  const sheetCacheRef = useRef<Record<string, CachedSheetReviewState>>({});
  const restoredExtractionSigRef = useRef<string>('');
  const budgetInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const comparativeYear = getComparativeYear(selectedYear);

  const activeSheetPlan = useMemo(
    () => sheetPlans.find((p) => p.classification.sheetName === selectedSheetName) || null,
    [sheetPlans, selectedSheetName]
  );

  const activeSheetStatement: StatementType =
    activeSheetPlan?.targetStatement || statementType;

  const encodableItemsForActiveSheet = useMemo(
    () =>
      getEncodableItemsForStatement(
        allLineItems,
        activeSheetStatement,
        statementType,
        encodableItems
      ),
    [allLineItems, activeSheetStatement, statementType, encodableItems]
  );

  const includedPlans = useMemo(
    () => sheetPlans.filter((p) => p.included && Boolean(p.targetStatement)),
    [sheetPlans]
  );

  const unconfirmedTypoPlans = useMemo(
    () =>
      includedPlans.filter(
        (p) => p.classification.matchStatus === 'misspelled' && !p.typoConfirmed
      ),
    [includedPlans]
  );

  const effectiveDivisionId = targetDivisionId || divisionId;
  const effectiveDivisionName = useMemo(
    () =>
      availableDivisions.find((d) => d.id === effectiveDivisionId)?.name ||
      divisionName,
    [availableDivisions, effectiveDivisionId, divisionName]
  );

  // Initialize workbook sheet classification plan when modal opens with a new workbook
  useEffect(() => {
    if (!isOpen || !workbook) return;

    sheetCacheRef.current = {};
    restoredExtractionSigRef.current = '';

    const classified = classifyWorkbookSheets(workbook, availableDivisions, fileName);
    const isSingleUnrecognized =
      workbook.SheetNames.length === 1 && classified[0]?.matchStatus === 'unrecognized';

    const initialPlans: SheetImportPlanItem[] = classified.map((c, idx) => ({
      classification: c,
      targetStatement:
        isSingleUnrecognized && idx === 0 ? statementType : c.statementType,
      included: isSingleUnrecognized && idx === 0 ? true : c.defaultIncluded,
      typoConfirmed: c.matchStatus !== 'misspelled',
    }));

    // Classify the workbook's division from top-of-sheet context clues
    const candidatePlans = initialPlans.some((p) => p.included)
      ? initialPlans.filter((p) => p.included)
      : initialPlans;
    const divisionScores = new Map<
      string,
      { score: number; detection: SheetDivisionDetection }
    >();
    candidatePlans.forEach((p) => {
      const det = p.classification.detectedDivision;
      if (!det?.divisionId || det.confidence === 'none') return;
      const weight = det.confidence === 'high' ? 4 : 1;
      const existing = divisionScores.get(det.divisionId);
      if (existing) {
        existing.score += weight;
        if (det.confidence === 'high' && existing.detection.confidence !== 'high') {
          existing.detection = det;
        }
      } else {
        divisionScores.set(det.divisionId, { score: weight, detection: det });
      }
    });
    let bestWorkbookDet: SheetDivisionDetection | null = null;
    let bestScore = -1;
    for (const { score, detection } of divisionScores.values()) {
      if (score > bestScore) {
        bestScore = score;
        bestWorkbookDet = detection;
      }
    }
    const autoTargetId = bestWorkbookDet?.divisionId ?? divisionId;
    setDetectedWorkbookDivision(bestWorkbookDet);
    setTargetDivisionId(autoTargetId);
    setIsDivisionConfirmed(autoTargetId === divisionId);
    setPendingSaveConfirmAction(null);

    const preferredPlan =
      initialPlans.find((p) => p.included && p.targetStatement === statementType) ||
      initialPlans.find((p) => p.included) ||
      initialPlans.find((p) => p.classification.statementType === statementType) ||
      initialPlans[0];

    const initialSheetName =
      preferredPlan?.classification.sheetName ||
      pickBestPositionSheetName(workbook, statementType);

    setSheetPlans(initialPlans);
    setIsSheetPlanTableOpen(
      initialPlans.some((p) => p.classification.matchStatus === 'misspelled')
    );
    setSelectedSheetName(initialSheetName);
    setRows([]);
    setInspectedTarget(null);
    setInspection(null);
    setFilterMode('all');
    setRowSearchQuery('');
    setIsColumnSettingsOpen(false);
    setShowAllPreviewRows(false);
    setActiveAuditScrollTarget(null);
    setActiveDiscrepancyId(null);
    setRememberAliasMap({});
    setPendingDupPeersByRowId({});
    setAcceptedDuplicateItemIds({});
    setHighlightedRowId(null);
    setDismissedLumpedKey('');
    setIsLumpedDepPromptOpen(false);
    setStep3ViewMode('draft');
    setVerifyOnlyOverrides({});
    setCollapsedDiffTargets({});
    setIsDbCheckOpen(false);
    setIsSummaryTotalsOpen(false);
    setExpandedAggRowIds({});
    setManualBegCash2024(null);
    setIsEditingModalBegCash2024(false);
    setModalBegCash2024Input('');
    setManualBegNetAssets2024(null);
    setIsEditingModalBegNa2024(false);
    setModalBegNa2024Input('');
    setManualAmountTextByKey({});
    setBudgetInspection(null);
    setBudgetYear(selectedYear);
    setBudgetRows([]);
    setBudgetManualTextByKey({});
  }, [isOpen, workbook]);

  const persistCurrentSheetToCache = useCallback(() => {
    if (
      !selectedSheetName ||
      !inspectedTarget ||
      inspectedTarget.sheetName !== selectedSheetName
    ) {
      return;
    }
    sheetCacheRef.current[selectedSheetName] = {
      targetStatement: inspectedTarget.statementType,
      inspection,
      yearTargets,
      startRow1Based,
      lineItemColOverride,
      rows,
      rememberAliasMap,
      acceptedDuplicateItemIds,
      verifyOnlyOverrides,
      manualBegCash2024,
      manualBegNetAssets2024,
      manualAmountTextByKey,
      budgetInspection,
      budgetYear,
      budgetRows,
      budgetManualTextByKey,
    };
  }, [
    selectedSheetName,
    inspectedTarget,
    inspection,
    yearTargets,
    startRow1Based,
    lineItemColOverride,
    rows,
    rememberAliasMap,
    acceptedDuplicateItemIds,
    verifyOnlyOverrides,
    manualBegCash2024,
    manualBegNetAssets2024,
    manualAmountTextByKey,
    budgetInspection,
    budgetYear,
    budgetRows,
    budgetManualTextByKey,
  ]);

  const handleSelectActiveSheet = useCallback(
    (nextSheetName: string) => {
      if (nextSheetName === selectedSheetName) return;
      persistCurrentSheetToCache();
      setFilterMode('all');
      setRowSearchQuery('');
      setStep3ViewMode('draft');
      setIsDbCheckOpen(false);
      setIsSummaryTotalsOpen(false);
      setShowAllPreviewRows(false);
      setActiveAuditScrollTarget(null);
      setActiveDiscrepancyId(null);
      setActiveDropdownRowId(null);
      setPendingDupPeersByRowId({});
      setHighlightedRowId(null);
      setIsLumpedDepPromptOpen(false);
      setSelectedSheetName(nextSheetName);
    },
    [selectedSheetName, persistCurrentSheetToCache]
  );

  // Inspect selected sheet (or restore cached edits) whenever active sheet or its target statement changes
  useEffect(() => {
    if (!isOpen || !workbook || !selectedSheetName) return;
    const sheet = workbook.Sheets[selectedSheetName];
    if (!sheet) return;

    const aliases = loadSavedPositionAliases(activeSheetStatement);
    setSavedAliases(aliases);

    const cached = sheetCacheRef.current[selectedSheetName];
    if (cached && cached.targetStatement === activeSheetStatement) {
      const encItems = getEncodableItemsForStatement(
        allLineItems,
        activeSheetStatement,
        statementType,
        encodableItems
      );
      restoredExtractionSigRef.current = buildExtractionSig(
        selectedSheetName,
        activeSheetStatement,
        cached.yearTargets,
        cached.startRow1Based,
        cached.lineItemColOverride,
        encItems.length,
        aliases
      );
      setInspection(cached.inspection);
      setYearTargets(cached.yearTargets);
      setStartRow1Based(cached.startRow1Based);
      setLineItemColOverride(cached.lineItemColOverride);
      setRows(cached.rows);
      setRememberAliasMap(cached.rememberAliasMap);
      setAcceptedDuplicateItemIds(cached.acceptedDuplicateItemIds);
      setVerifyOnlyOverrides(cached.verifyOnlyOverrides);
      setManualBegCash2024(cached.manualBegCash2024);
      setManualBegNetAssets2024(cached.manualBegNetAssets2024);
      setManualAmountTextByKey(cached.manualAmountTextByKey);
      setBudgetInspection(cached.budgetInspection);
      setBudgetYear(cached.budgetYear);
      setBudgetRows(cached.budgetRows);
      setBudgetManualTextByKey(cached.budgetManualTextByKey);
      setIsColumnSettingsOpen(false);
      setInspectedTarget({
        workbook,
        sheetName: selectedSheetName,
        statementType: activeSheetStatement,
      });
      return;
    }

    restoredExtractionSigRef.current = '';

    if (activeSheetStatement === 'budget_comparison') {
      const bInsp = extractBudgetComparisonFromSheet(sheet, selectedYear);
      setBudgetInspection(bInsp);
      setBudgetYear(bInsp.detectedYear);
      setBudgetRows(normalizeExtractedBudgetRows(bInsp.rows));
      setBudgetManualTextByKey({});
      setInspection(null);
      setYearTargets([]);
      setRows([]);
      setRememberAliasMap({});
      setAcceptedDuplicateItemIds({});
      setVerifyOnlyOverrides({});
      setManualBegCash2024(null);
      setManualBegNetAssets2024(null);
      setManualAmountTextByKey({});
      setIsColumnSettingsOpen(false);
      setInspectedTarget({
        workbook,
        sheetName: selectedSheetName,
        statementType: 'budget_comparison',
      });
      return;
    }

    const result = inspectPositionWorksheet(sheet, selectedSheetName, selectedYear, comparativeYear);
    const { yearTargets: nextTargets, startRow1Based: nextStart, openColSettings } =
      buildInitialSheetParams(result, selectedYear);

    setInspection(result);
    setLineItemColOverride('auto');
    setStartRow1Based(nextStart);
    setYearTargets(nextTargets);
    setIsColumnSettingsOpen(openColSettings);
    setRows([]);
    setRememberAliasMap({});
    setAcceptedDuplicateItemIds({});
    setVerifyOnlyOverrides({});
    setManualBegCash2024(null);
    setIsEditingModalBegCash2024(false);
    setModalBegCash2024Input('');
    setManualBegNetAssets2024(null);
    setIsEditingModalBegNa2024(false);
    setModalBegNa2024Input('');
    setManualAmountTextByKey({});
    setBudgetInspection(null);
    setBudgetRows([]);
    setBudgetManualTextByKey({});

    setInspectedTarget({
      workbook,
      sheetName: selectedSheetName,
      statementType: activeSheetStatement,
    });
  }, [
    isOpen,
    workbook,
    selectedSheetName,
    activeSheetStatement,
    selectedYear,
    comparativeYear,
    allLineItems,
    statementType,
    encodableItems,
  ]);

  // Re-extract rows whenever sheet, year column targets, start row, or line item column override changes
  useEffect(() => {
    if (
      !isOpen ||
      !workbook ||
      !selectedSheetName ||
      activeSheetStatement === 'budget_comparison' ||
      !inspectedTarget ||
      inspectedTarget.workbook !== workbook ||
      inspectedTarget.sheetName !== selectedSheetName ||
      inspectedTarget.statementType !== activeSheetStatement
    ) {
      return;
    }

    const currentSig = buildExtractionSig(
      selectedSheetName,
      activeSheetStatement,
      yearTargets,
      startRow1Based,
      lineItemColOverride,
      encodableItemsForActiveSheet.length,
      savedAliases
    );
    if (restoredExtractionSigRef.current === currentSig) {
      return;
    }
    restoredExtractionSigRef.current = '';

    const sheet = workbook.Sheets[selectedSheetName];
    if (!sheet) return;

    const extracted = extractPositionRowsFromSheet(
      sheet,
      yearTargets,
      Math.max(0, startRow1Based - 1),
      lineItemColOverride,
      encodableItemsForActiveSheet,
      savedAliases,
      activeSheetStatement
    );
    setRows((prev) => {
      const manualRows = prev.filter((r) => r.rowId.startsWith('manual-row-'));
      if (manualRows.length === 0) return extracted;
      return [
        ...extracted,
        ...manualRows.map((m) => {
          const nextAmounts = { ...m.amountsByTargetId };
          yearTargets.forEach((t) => {
            if (!(t.id in nextAmounts)) nextAmounts[t.id] = null;
          });
          return { ...m, amountsByTargetId: nextAmounts };
        }),
      ];
    });
  }, [
    isOpen,
    activeSheetStatement,
    workbook,
    selectedSheetName,
    inspectedTarget,
    yearTargets,
    startRow1Based,
    lineItemColOverride,
    encodableItemsForActiveSheet,
    savedAliases,
  ]);

  const lumpedDepRows = useMemo(
    () => (activeSheetStatement === 'position' ? rows.filter((r) => r.isLumpedDepreciation) : []),
    [rows, activeSheetStatement]
  );

  // Trigger lumped depreciation prompt separately so dismissing it never re-runs sheet extraction
  useEffect(() => {
    if (!isOpen || activeSheetStatement !== 'position' || lumpedDepRows.length === 0) return;
    const lumpedKey = `${fileName}::${selectedSheetName}::${lumpedDepRows
      .map((r) => r.excelRowNumber)
      .join(',')}`;
    if (dismissedLumpedKey !== lumpedKey) {
      setIsLumpedDepPromptOpen(true);
    }
  }, [isOpen, activeSheetStatement, fileName, selectedSheetName, lumpedDepRows, dismissedLumpedKey]);

  const enabledTargets = useMemo(() => yearTargets.filter((t) => t.enabled), [yearTargets]);

  const hasEnabled2024Target = useMemo(
    () => enabledTargets.some((t) => t.targetYear === '2024'),
    [enabledTargets]
  );

  const resolvedBegCash2024 = useMemo(() => {
    if (activeSheetStatement !== 'cash_flows') return 0;
    if (manualBegCash2024 !== null) return manualBegCash2024;
    const target2024Ids = new Set(
      enabledTargets.filter((t) => t.targetYear === '2024').map((t) => t.id)
    );
    for (const r of rows) {
      if (!r.included || r.selectedLineItemId !== 'cf-sum-beg-cash') continue;
      for (const tid of target2024Ids) {
        const val = r.amountsByTargetId[tid];
        if (val !== null && val !== undefined && Math.abs(val) >= 0.005) {
          return val;
        }
      }
    }
    return dataStore['2024']?.[effectiveDivisionId]?.['cf-sum-beg-cash'] ?? 0;
  }, [activeSheetStatement, manualBegCash2024, enabledTargets, rows, dataStore, effectiveDivisionId]);

  const handleUpdateModalBegCash2024 = (amount: number) => {
    setManualBegCash2024(amount);
    setIsEditingModalBegCash2024(false);
    const target2024Ids = new Set(
      yearTargets.filter((t) => t.targetYear === '2024').map((t) => t.id)
    );
    if (target2024Ids.size > 0) {
      setRows((prev) =>
        prev.map((r) => {
          if (r.selectedLineItemId !== 'cf-sum-beg-cash') return r;
          const nextAmounts = { ...r.amountsByTargetId };
          target2024Ids.forEach((tid) => {
            nextAmounts[tid] = amount;
          });
          return { ...r, included: true, amountsByTargetId: nextAmounts };
        })
      );
    }
  };

  const handleUpdateModalBegNa2024 = (amount: number) => {
    setManualBegNetAssets2024(amount);
    setIsEditingModalBegNa2024(false);
    const target2024Ids = new Set(
      yearTargets.filter((t) => t.targetYear === '2024').map((t) => t.id)
    );
    if (target2024Ids.size > 0) {
      setRows((prev) =>
        prev.map((r) => {
          if (r.selectedLineItemId !== 'na-beg-balance') return r;
          const nextAmounts = { ...r.amountsByTargetId };
          target2024Ids.forEach((tid) => {
            nextAmounts[tid] = amount;
          });
          return { ...r, included: true, amountsByTargetId: nextAmounts };
        })
      );
    }
  };

  const itemById = useMemo(() => {
    const map = new Map<string, LineItemDefinition>();
    encodableItemsForActiveSheet.forEach((item) => map.set(item.id, item));
    return map;
  }, [encodableItemsForActiveSheet]);

  const sameNameVariantsByNormName = useMemo(() => {
    const byName = new Map<string, LineItemDefinition[]>();
    encodableItemsForActiveSheet.forEach((item) => {
      const key = normalizeAliasKey(item.name);
      if (!key) return;
      const list = byName.get(key) || [];
      list.push(item);
      byName.set(key, list);
    });
    const multi = new Map<string, LineItemDefinition[]>();
    byName.forEach((list, key) => {
      if (list.length > 1) {
        const sorted = [...list].sort((a, b) => {
          const aNonOp = a.section === 'NON_OPERATING' ? 0 : 1;
          const bNonOp = b.section === 'NON_OPERATING' ? 0 : 1;
          if (aNonOp !== bNonOp) return aNonOp - bNonOp;
          return a.order - b.order;
        });
        multi.set(key, sorted);
      }
    });
    return multi;
  }, [encodableItemsForActiveSheet]);

  const deferredRows = useDeferredValue(rows);
  const deferredSearchQuery = useDeferredValue(rowSearchQuery);

  // Detect duplicate target lineItemIds among included rows and separate pending vs user-accepted duplications
  const {
    duplicateLineItemIds,
    duplicateGroups,
    duplicateInfoByRowId,
    duplicateRowCount,
    acceptedDuplicateLineItemIds,
    acceptedDuplicateGroups,
    acceptedDuplicateInfoByRowId,
    acceptedDuplicateRowCount,
  } = useMemo(() => {
    const byTarget = new Map<string, ExtractedPositionRow[]>();
    rows.forEach((r) => {
      if (r.included && r.selectedLineItemId) {
        const list = byTarget.get(r.selectedLineItemId) || [];
        list.push(r);
        byTarget.set(r.selectedLineItemId, list);
      }
    });

    const dups = new Set<string>();
    const groups: {
      lineItemId: string;
      officialName: string;
      groupNumber: number;
      rows: ExtractedPositionRow[];
    }[] = [];
    const infoByRowId: Record<
      string,
      { groupNumber: number; peers: ExtractedPositionRow[] }
    > = {};
    let totalDupRows = 0;

    const acceptedDups = new Set<string>();
    const acceptedGroups: {
      lineItemId: string;
      officialName: string;
      groupNumber: number;
      rows: ExtractedPositionRow[];
    }[] = [];
    const acceptedInfoByRowId: Record<
      string,
      { groupNumber: number; peers: ExtractedPositionRow[] }
    > = {};
    let totalAcceptedDupRows = 0;

    byTarget.forEach((groupRows, lineItemId) => {
      if (groupRows.length > 1) {
        const officialName = itemById.get(lineItemId)?.name || groupRows[0].rawName;
        if (acceptedDuplicateItemIds[lineItemId]) {
          acceptedDups.add(lineItemId);
          const groupNumber = acceptedGroups.length + 1;
          acceptedGroups.push({ lineItemId, officialName, groupNumber, rows: groupRows });
          totalAcceptedDupRows += groupRows.length;
          groupRows.forEach((row) => {
            acceptedInfoByRowId[row.rowId] = {
              groupNumber,
              peers: groupRows.filter((other) => other.rowId !== row.rowId),
            };
          });
        } else {
          dups.add(lineItemId);
          const groupNumber = groups.length + 1;
          groups.push({ lineItemId, officialName, groupNumber, rows: groupRows });
          totalDupRows += groupRows.length;
          groupRows.forEach((row) => {
            infoByRowId[row.rowId] = {
              groupNumber,
              peers: groupRows.filter((other) => other.rowId !== row.rowId),
            };
          });
        }
      }
    });

    return {
      duplicateLineItemIds: dups,
      duplicateGroups: groups,
      duplicateInfoByRowId: infoByRowId,
      duplicateRowCount: totalDupRows,
      acceptedDuplicateLineItemIds: acceptedDups,
      acceptedDuplicateGroups: acceptedGroups,
      acceptedDuplicateInfoByRowId: acceptedInfoByRowId,
      acceptedDuplicateRowCount: totalAcceptedDupRows,
    };
  }, [rows, itemById, acceptedDuplicateItemIds]);

  const jumpToAccountRow = useCallback(
    (targetRowId: string, opts?: { openAccounts?: boolean; isSkipped?: boolean }) => {
      if (opts?.openAccounts) {
        setStep3ViewMode('accounts');
      }
      setFilterMode((prev) => {
        if (opts?.isSkipped) return 'skipped';
        return prev === 'matched' || prev === 'skipped' ? 'all' : prev;
      });
      setRowSearchQuery('');
      setHighlightedRowId(targetRowId);
      window.setTimeout(() => {
        const el = document.getElementById(`import-row-${targetRowId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      window.setTimeout(() => {
        setHighlightedRowId((prev) => (prev === targetRowId ? null : prev));
      }, 2400);
    },
    []
  );

  const stats = useMemo(() => {
    let exactOrAlias = 0;
    let suggested = 0;
    let unmatched = 0;
    let includedCount = 0;
    let skippedSummaryCount = 0;

    rows.forEach((r) => {
      if (r.isSummaryRow && !r.included) {
        skippedSummaryCount++;
        return;
      }
      if (!r.included) return;
      includedCount++;
      if (!r.selectedLineItemId) {
        unmatched++;
      } else if (
        r.userModified ||
        r.recommendation.matchType === 'exact' ||
        r.recommendation.matchType === 'alias' ||
        r.recommendation.matchType === 'normalized'
      ) {
        exactOrAlias++;
      } else {
        suggested++;
      }
    });

    return {
      total: rows.filter((r) => !r.isSummaryRow || r.included).length,
      includedCount,
      exactOrAlias,
      suggested,
      unmatched,
      attentionCount: suggested + unmatched,
      skippedSummaryCount,
    };
  }, [rows]);

  // Loose Accounting Equation Check (Assets = Liabilities + Equity) + Culprit Diagnostics per enabled year
  const accountingVerificationByTarget = useMemo(() => {
    const excelTotalAssetsRow = deferredRows.find((r) => r.summaryKind === 'total_assets');
    const excelTotalLiabRow = deferredRows.find((r) => r.summaryKind === 'total_liabilities');
    const excelTotalEquityRow = deferredRows.find((r) => r.summaryKind === 'total_equity');
    const excelTotalLiabEquityRow = deferredRows.find((r) => r.summaryKind === 'total_liabilities_equity');

    const excludedLumpedDepRows = deferredRows.filter((r) => r.isLumpedDepreciation && !r.included);

    return enabledTargets.map((target) => {
      let computedAssetsSum = 0;
      let computedLiabilitiesSum = 0;
      let computedEquitySum = 0;

      const unmatchedIncludedRows: { rowNumber: number; rawName: string; amount: number }[] = [];
      const uncheckedLeafRows: { rowNumber: number; rawName: string; amount: number }[] = [];

      deferredRows.forEach((r) => {
        const rawAmt = r.amountsByTargetId[target.id];
        if (rawAmt === null || rawAmt === undefined || Math.abs(rawAmt) < 0.005) return;

        if (!r.included) {
          if (!r.isSummaryRow) {
            uncheckedLeafRows.push({
              rowNumber: r.excelRowNumber,
              rawName: r.rawName,
              amount: rawAmt,
            });
          }
          return;
        }

        if (!r.selectedLineItemId) {
          unmatchedIncludedRows.push({
            rowNumber: r.excelRowNumber,
            rawName: r.rawName,
            amount: rawAmt,
          });
          return;
        }

        const def = itemById.get(r.selectedLineItemId);
        if (!def) return;
        const effective = def.isContra ? -Math.abs(rawAmt) : rawAmt;
        if (def.section === 'ASSETS') {
          computedAssetsSum += effective;
        } else if (def.section === 'LIABILITIES') {
          computedLiabilitiesSum += effective;
        } else if (def.section === 'EQUITY' || def.subsection === 'Net Assets/Equity') {
          computedEquitySum += effective;
        }
      });

      const computedLiabEquitySum = computedLiabilitiesSum + computedEquitySum;
      const signedEquationDiff = computedAssetsSum - computedLiabEquitySum;
      const absEquationDiff = Math.abs(signedEquationDiff);
      const isExactBalanced = absEquationDiff < 0.01;
      const isLooseBalanced = absEquationDiff <= 1.0;

      const excelAssetsVal = excelTotalAssetsRow
        ? excelTotalAssetsRow.amountsByTargetId[target.id] ?? null
        : null;
      const excelLiabVal = excelTotalLiabRow
        ? excelTotalLiabRow.amountsByTargetId[target.id] ?? null
        : null;
      const excelEquityVal = excelTotalEquityRow
        ? excelTotalEquityRow.amountsByTargetId[target.id] ?? null
        : null;
      const excelLiabEquityVal = excelTotalLiabEquityRow
        ? excelTotalLiabEquityRow.amountsByTargetId[target.id] ?? null
        : null;

      const assetsDiff =
        excelAssetsVal !== null ? Math.abs(excelAssetsVal - computedAssetsSum) : null;

      // Identify most likely culprit(s) when a variance exists
      const culprits: string[] = [];

      const lumpedDepBreakdown = excludedLumpedDepRows
        .map((r) => ({
          rowNumber: r.excelRowNumber,
          rawName: r.rawName,
          mag: Math.abs(r.amountsByTargetId[target.id] ?? 0),
        }))
        .filter((x) => x.mag >= 0.01);

      const totalExcludedDepMag = lumpedDepBreakdown.reduce((acc, x) => acc + x.mag, 0);

      if (!isLooseBalanced) {
        // 1. Check if excluded lumped Accumulated Depreciation explains the exact (or partial) variance
        if (totalExcludedDepMag > 0) {
          const desc = lumpedDepBreakdown
            .map((x) => `Row ${x.rowNumber} ("${x.rawName}": ₱${formatAccounting(x.mag)})`)
            .join(', ');

          if (signedEquationDiff > 0 && Math.abs(signedEquationDiff - totalExcludedDepMag) <= 1.0) {
            culprits.push(
              `Most likely culprit: Excluded lumped Accumulated Depreciation (${desc}) — Assets are higher by ₱${formatAccounting(
                totalExcludedDepMag
              )} because the combined depreciation could not be assigned to individual PPE classes.`
            );
          } else if (Math.abs(absEquationDiff - totalExcludedDepMag) <= 1.0) {
            culprits.push(
              `Most likely culprit: Excluded lumped Accumulated Depreciation (${desc}) matches the ₱${formatAccounting(
                absEquationDiff
              )} variance.`
            );
          } else {
            culprits.push(
              `Likely contributor: Excluded lumped Accumulated Depreciation (${desc}) is omitted from Assets (remaining variance after depreciation: ₱${formatAccounting(
                Math.abs(signedEquationDiff - totalExcludedDepMag)
              )}).`
            );
          }
        }

        // 2. Check unmatched included rows (not yet assigned to Assets / Liabilities / Equity)
        if (unmatchedIncludedRows.length > 0) {
          const unmatchedSum = unmatchedIncludedRows.reduce((acc, u) => acc + u.amount, 0);
          const singleMatch = unmatchedIncludedRows.find(
            (u) => Math.abs(Math.abs(u.amount) - absEquationDiff) <= 1.0
          );
          if (singleMatch) {
            culprits.push(
              `Likely culprit: Unmatched Row ${singleMatch.rowNumber} ("${singleMatch.rawName}": ₱${formatAccounting(
                singleMatch.amount
              )}) has not been mapped to an official Assets, Liabilities, or Equity account yet.`
            );
          } else if (Math.abs(Math.abs(unmatchedSum) - absEquationDiff) <= 1.0) {
            culprits.push(
              `Likely culprit: ${unmatchedIncludedRows.length} unmatched row(s) totaling ₱${formatAccounting(
                unmatchedSum
              )} are not yet counted in Assets, Liabilities, or Equity.`
            );
          } else {
            culprits.push(
              `${unmatchedIncludedRows.length} included row(s) totaling ₱${formatAccounting(
                unmatchedSum
              )} still need a matched line item ("Needs Match") and are excluded from totals.`
            );
          }
        }

        // 3. Check manually unchecked leaf rows
        if (uncheckedLeafRows.length > 0) {
          const singleUnchecked = uncheckedLeafRows.find(
            (u) => Math.abs(Math.abs(u.amount) - absEquationDiff) <= 1.0
          );
          if (singleUnchecked) {
            culprits.push(
              `Likely culprit: Unchecked Row ${singleUnchecked.rowNumber} ("${singleUnchecked.rawName}": ₱${formatAccounting(
                singleUnchecked.amount
              )}) matches the ₱${formatAccounting(absEquationDiff)} variance.`
            );
          }
        }

        // 4. Pinpoint which section differs from the Excel sheet's own Total rows (if present)
        if (
          excelAssetsVal !== null &&
          Math.abs(computedAssetsSum - excelAssetsVal) > 1.0 &&
          Math.abs(Math.abs(computedAssetsSum - excelAssetsVal) - totalExcludedDepMag) > 1.0
        ) {
          culprits.push(
            `Assets section differs from sheet "Total Assets" (₱${formatAccounting(
              excelAssetsVal
            )}) by ₱${formatAccounting(Math.abs(computedAssetsSum - excelAssetsVal))}.`
          );
        }
        if (excelLiabVal !== null && Math.abs(computedLiabilitiesSum - excelLiabVal) > 1.0) {
          culprits.push(
            `Liabilities section differs from sheet "Total Liabilities" (₱${formatAccounting(
              excelLiabVal
            )}) by ₱${formatAccounting(Math.abs(computedLiabilitiesSum - excelLiabVal))}.`
          );
        }
        if (excelEquityVal !== null && Math.abs(computedEquitySum - excelEquityVal) > 1.0) {
          culprits.push(
            `Equity section differs from sheet Equity total (₱${formatAccounting(
              excelEquityVal
            )}) by ₱${formatAccounting(Math.abs(computedEquitySum - excelEquityVal))}.`
          );
        }
        if (
          excelLiabEquityVal !== null &&
          Math.abs(computedLiabEquitySum - excelLiabEquityVal) > 1.0
        ) {
          culprits.push(
            `Liabilities + Equity differs from sheet "Total Liabilities & Equity" (₱${formatAccounting(
              excelLiabEquityVal
            )}) by ₱${formatAccounting(Math.abs(computedLiabEquitySum - excelLiabEquityVal))}.`
          );
        }

      }

      return {
        target,
        computedAssetsSum,
        computedLiabilitiesSum,
        computedEquitySum,
        computedLiabEquitySum,
        signedEquationDiff,
        absEquationDiff,
        isExactBalanced,
        isLooseBalanced,
        excelAssetsVal,
        excelAssetsRowNumber: excelTotalAssetsRow?.excelRowNumber ?? null,
        excelLiabVal,
        excelLiabRowNumber: excelTotalLiabRow?.excelRowNumber ?? null,
        excelEquityVal,
        excelEquityRowNumber: excelTotalEquityRow?.excelRowNumber ?? null,
        excelLiabEquityVal,
        excelLiabEquityRowNumber: excelTotalLiabEquityRow?.excelRowNumber ?? null,
        assetsDiff,
        culprits,
        unmatchedCount: unmatchedIncludedRows.length,
      };
    });
  }, [deferredRows, enabledTargets, itemById]);

  // Other statements (Performance, Cash Flows, Net Assets) verification summaries per enabled target
  const otherStatementVerificationByTarget = useMemo(() => {
    if (
      activeSheetStatement === 'position' ||
      activeSheetStatement === 'budget_comparison'
    ) {
      return [];
    }

    const excelTotalRevenueRow = deferredRows.find((r) => r.summaryKind === 'total_revenue');
    const excelTotalExpensesRow = deferredRows.find((r) => r.summaryKind === 'total_expenses');
    const excelSurplusRows = deferredRows.filter((r) => r.summaryKind === 'surplus_deficit');
    const excelPeriodSurplusRow = excelSurplusRows[excelSurplusRows.length - 1];
    const excelCashIncDecRow = deferredRows.find((r) => r.summaryKind === 'cash_increase_decrease');

    // Build merged data store for Cash Flows and Net Assets so Jan 1 -> Dec 31 chains accurately across 2024 -> 2025+
    const mergedCfStore: FinancialDataStore = {};
    if (activeSheetStatement === 'cash_flows' || activeSheetStatement === 'net_assets') {
      Object.entries(dataStore).forEach(([yr, divMap]) => {
        if (divMap[effectiveDivisionId]) {
          mergedCfStore[yr] = { [effectiveDivisionId]: { ...divMap[effectiveDivisionId] } };
        }
      });
      const orderedAsc = [...enabledTargets].sort(
        (a, b) => Number(a.targetYear) - Number(b.targetYear)
      );
      orderedAsc.forEach((target) => {
        const existingForYear = mergedCfStore[target.targetYear]?.[effectiveDivisionId] || {};
        const nextForYear: Record<string, number> = { ...existingForYear };
        encodableItemsForActiveSheet.forEach((item) => {
          if (item.id === 'cf-sum-beg-cash' || item.id === 'na-beg-balance') return;
          delete nextForYear[item.id];
        });
        deferredRows.forEach((r) => {
          if (!r.included || !r.selectedLineItemId) return;
          if (r.selectedLineItemId === 'cf-sum-beg-cash' && target.targetYear !== '2024') return;
          if (r.selectedLineItemId === 'na-beg-balance' && target.targetYear !== '2024') return;
          const amt = r.amountsByTargetId[target.id];
          if (amt === null || amt === undefined || Math.abs(amt) < 0.005) return;
          const def = itemById.get(r.selectedLineItemId);
          const normalizedAmt = def?.isContra ? Math.abs(amt) : amt;
          nextForYear[r.selectedLineItemId] =
            Math.round(((nextForYear[r.selectedLineItemId] || 0) + normalizedAmt) * 10000) / 10000;
        });
        if (activeSheetStatement === 'cash_flows' && target.targetYear === '2024' && manualBegCash2024 !== null) {
          nextForYear['cf-sum-beg-cash'] = manualBegCash2024;
        }
        if (activeSheetStatement === 'net_assets' && target.targetYear === '2024' && manualBegNetAssets2024 !== null) {
          nextForYear['na-beg-balance'] = manualBegNetAssets2024;
        }
        mergedCfStore[target.targetYear] = { [effectiveDivisionId]: nextForYear };
      });
    }

    return enabledTargets.map((target) => {
      let revenueSum = 0;
      let psSum = 0;
      let mooeSum = 0;
      let finSum = 0;
      let nonCashSum = 0;
      let expensesSum = 0;
      let transfersFromSum = 0;
      let transfersToSum = 0;
      let nonOpSum = 0;
      let lossesSum = 0;

      let opIn = 0;
      let opOut = 0;
      let invIn = 0;
      let invOut = 0;
      let finIn = 0;
      let finOut = 0;

      let begAdjSum = 0;
      let cyChangesSum = 0;

      const unmatchedIncludedRows: { rowNumber: number; rawName: string; amount: number }[] = [];

      deferredRows.forEach((r) => {
        const rawAmt = r.amountsByTargetId[target.id];
        if (rawAmt === null || rawAmt === undefined || Math.abs(rawAmt) < 0.005) return;
        if (!r.included) return;

        if (!r.selectedLineItemId) {
          unmatchedIncludedRows.push({
            rowNumber: r.excelRowNumber,
            rawName: r.rawName,
            amount: rawAmt,
          });
          return;
        }

        const def = itemById.get(r.selectedLineItemId);
        if (!def) return;
        const effective = def.isContra ? -Math.abs(rawAmt) : rawAmt;

        if (activeSheetStatement === 'performance') {
          if (def.section === 'REVENUE') revenueSum += effective;
          else if (def.section === 'EXPENSES') {
            expensesSum += effective;
            if (def.group === 'Personnel Services') psSum += effective;
            else if (def.group === 'Maintenance and Other Operating Expenses') mooeSum += effective;
            else if (def.group === 'Financial Expenses') finSum += effective;
            else nonCashSum += effective;
          } else if (def.section === 'TRANSFERS') {
            if (def.group.startsWith('Less:')) {
              transfersToSum += effective;
            } else {
              transfersFromSum += effective;
            }
          } else if (def.section === 'NON_OPERATING') {
            nonOpSum += effective;
          } else if (def.section === 'LOSSES') {
            lossesSum += Math.abs(effective);
          }
        } else if (activeSheetStatement === 'cash_flows') {
          const isOut = def.subgroup === 'Cash Outflows';
          if (def.section === 'CASH_OPERATING') {
            if (isOut) opOut += effective;
            else opIn += effective;
          } else if (def.section === 'CASH_INVESTING') {
            if (isOut) invOut += effective;
            else invIn += effective;
          } else if (def.section === 'CASH_FINANCING') {
            if (isOut) finOut += effective;
            else finIn += effective;
          }
        } else if (activeSheetStatement === 'net_assets') {
          if (def.group === 'Adjustments to Beginning Balance') begAdjSum += effective;
          else if (def.group === 'Changes in Net Assets/Equity for the Calendar Year') {
            cyChangesSum += effective;
          }
        }
      });

      const transfersSum = transfersFromSum - transfersToSum;
      const nonOpNetSum = nonOpSum - lossesSum;
      const opsSurplus = revenueSum - expensesSum;
      const periodSurplus = opsSurplus + transfersSum + nonOpNetSum;
      const netOp = opIn - opOut;
      const netInv = invIn - invOut;
      const netFin = finIn - finOut;
      const netCashChange = netOp + netInv + netFin;
      const netAssetsChange = begAdjSum + cyChangesSum;

      const warnings: string[] = [];
      const rowFlags: Partial<Record<DraftAuditFlagKey, string>> = {};
      if (unmatchedIncludedRows.length > 0) {
        const unmatchedSum = unmatchedIncludedRows.reduce((s, u) => s + u.amount, 0);
        warnings.push(
          `${unmatchedIncludedRows.length} included row(s) totaling ₱${formatAccounting(
            unmatchedSum
          )} still need an official account match.`
        );
      }

      if (activeSheetStatement === 'performance') {
        const sheetRev = excelTotalRevenueRow?.amountsByTargetId[target.id] ?? null;
        if (sheetRev !== null && Math.abs(sheetRev - revenueSum) > 1.0) {
          const diff = Math.abs(sheetRev - revenueSum);
          warnings.push(
            `Computed Revenue (₱${formatAccounting(revenueSum)}) differs from sheet Total Revenue (₱${formatAccounting(
              sheetRev
            )}) by ₱${formatAccounting(diff)}.`
          );
          rowFlags.perf_revenue = `Diff vs sheet ₱${formatAccounting(diff)}`;
        }
        const sheetExp = excelTotalExpensesRow?.amountsByTargetId[target.id] ?? null;
        if (sheetExp !== null && Math.abs(sheetExp - expensesSum) > 1.0) {
          const diff = Math.abs(sheetExp - expensesSum);
          warnings.push(
            `Computed Operating Expenses (₱${formatAccounting(expensesSum)}) differs from sheet Total Expenses (₱${formatAccounting(
              sheetExp
            )}) by ₱${formatAccounting(diff)}.`
          );
          rowFlags.perf_expenses = `Diff vs sheet ₱${formatAccounting(diff)}`;
        }
        const sheetSurplus = excelPeriodSurplusRow?.amountsByTargetId[target.id] ?? null;
        if (
          sheetSurplus !== null &&
          Math.abs(sheetSurplus - periodSurplus) > 1.0 &&
          Math.abs(sheetSurplus - opsSurplus) > 1.0
        ) {
          const diff = Math.abs(sheetSurplus - periodSurplus);
          warnings.push(
            `Computed Surplus/(Deficit) (₱${formatAccounting(periodSurplus)}) differs from sheet Surplus/(Deficit) (₱${formatAccounting(
              sheetSurplus
            )}) by ₱${formatAccounting(diff)}.`
          );
          rowFlags.perf_surplus = `Diff vs sheet ₱${formatAccounting(diff)}`;
        }
      } else if (activeSheetStatement === 'cash_flows') {
        const sheetNetCash = excelCashIncDecRow?.amountsByTargetId[target.id] ?? null;
        if (sheetNetCash !== null && Math.abs(sheetNetCash - netCashChange) > 1.0) {
          const diff = Math.abs(sheetNetCash - netCashChange);
          warnings.push(
            `Computed Net Cash Change (₱${formatAccounting(netCashChange)}) differs from sheet Increase/(Decrease) in Cash (₱${formatAccounting(
              sheetNetCash
            )}) by ₱${formatAccounting(diff)}.`
          );
          rowFlags.cf_net_change = `Diff vs sheet ₱${formatAccounting(diff)}`;
        }
      }

      let jan1Cash = 0;
      let dec31Cash = netCashChange;
      let isJan1FromPriorDec31 = false;
      let jan1NetAssets = 0;
      let restatedNetAssets = 0;
      let dec31NetAssets = netAssetsChange;
      if (activeSheetStatement === 'cash_flows') {
        const colEntries: Record<string, number> = {
          ...(mergedCfStore[target.targetYear]?.[effectiveDivisionId] || {}),
        };
        encodableItemsForActiveSheet.forEach((item) => {
          if (item.id === 'cf-sum-beg-cash') return;
          delete colEntries[item.id];
        });
        deferredRows.forEach((r) => {
          if (!r.included || !r.selectedLineItemId) return;
          if (r.selectedLineItemId === 'cf-sum-beg-cash' && target.targetYear !== '2024') return;
          const amt = r.amountsByTargetId[target.id];
          if (amt === null || amt === undefined || Math.abs(amt) < 0.005) return;
          const def = itemById.get(r.selectedLineItemId);
          const normalizedAmt = def?.isContra ? Math.abs(amt) : amt;
          colEntries[r.selectedLineItemId] =
            Math.round(((colEntries[r.selectedLineItemId] || 0) + normalizedAmt) * 10000) / 10000;
        });
        if (target.targetYear === '2024' && manualBegCash2024 !== null) {
          colEntries['cf-sum-beg-cash'] = manualBegCash2024;
        }
        const cfSummary = calculateCashFlowsSummary(
          encodableItemsForActiveSheet,
          { ...mergedCfStore, [target.targetYear]: { [effectiveDivisionId]: colEntries } },
          target.targetYear,
          effectiveDivisionId
        );
        jan1Cash = cfSummary.january1Cash;
        dec31Cash = cfSummary.december31Cash;
        isJan1FromPriorDec31 = cfSummary.isJan1FromPriorDec31;
      } else if (activeSheetStatement === 'net_assets') {
        const colEntries: Record<string, number> = {
          ...(mergedCfStore[target.targetYear]?.[effectiveDivisionId] || {}),
        };
        encodableItemsForActiveSheet.forEach((item) => {
          if (item.id === 'na-beg-balance') return;
          delete colEntries[item.id];
        });
        deferredRows.forEach((r) => {
          if (!r.included || !r.selectedLineItemId) return;
          if (r.selectedLineItemId === 'na-beg-balance' && target.targetYear !== '2024') return;
          const amt = r.amountsByTargetId[target.id];
          if (amt === null || amt === undefined || Math.abs(amt) < 0.005) return;
          const def = itemById.get(r.selectedLineItemId);
          const normalizedAmt = def?.isContra ? Math.abs(amt) : amt;
          colEntries[r.selectedLineItemId] =
            Math.round(((colEntries[r.selectedLineItemId] || 0) + normalizedAmt) * 10000) / 10000;
        });
        if (target.targetYear === '2024' && manualBegNetAssets2024 !== null) {
          colEntries['na-beg-balance'] = manualBegNetAssets2024;
        }
        const naSummary = calculateNetAssetsSummary(
          { ...mergedCfStore, [target.targetYear]: { [effectiveDivisionId]: colEntries } },
          target.targetYear,
          effectiveDivisionId
        );
        jan1NetAssets = naSummary.january1Balance;
        restatedNetAssets = naSummary.restatedBalance;
        dec31NetAssets = naSummary.december31Balance;
      }

      const sheetRev = excelTotalRevenueRow?.amountsByTargetId[target.id] ?? null;
      const sheetExp = excelTotalExpensesRow?.amountsByTargetId[target.id] ?? null;
      const sheetSurplus = excelPeriodSurplusRow?.amountsByTargetId[target.id] ?? null;
      const sheetNetCash = excelCashIncDecRow?.amountsByTargetId[target.id] ?? null;

      return {
        target,
        isHealthy: warnings.length === 0,
        warnings,
        rowFlags,
        unmatchedCount: unmatchedIncludedRows.length,
        sheetRev,
        sheetRevRowNumber: excelTotalRevenueRow?.excelRowNumber ?? null,
        sheetExp,
        sheetExpRowNumber: excelTotalExpensesRow?.excelRowNumber ?? null,
        sheetSurplus,
        sheetSurplusRowNumber: excelPeriodSurplusRow?.excelRowNumber ?? null,
        sheetNetCash,
        sheetNetCashRowNumber: excelCashIncDecRow?.excelRowNumber ?? null,
        revenueSum,
        psSum,
        mooeSum,
        finSum,
        nonCashSum,
        expensesSum,
        transfersFromSum,
        transfersToSum,
        transfersSum,
        nonOpSum,
        lossesSum,
        nonOpNetSum,
        opsSurplus,
        periodSurplus,
        opIn,
        opOut,
        netOp,
        invIn,
        invOut,
        netInv,
        finIn,
        finOut,
        netFin,
        netCashChange,
        jan1Cash,
        dec31Cash,
        isJan1FromPriorDec31,
        begAdjSum,
        cyChangesSum,
        netAssetsChange,
        jan1NetAssets,
        restatedNetAssets,
        dec31NetAssets,
      };
    });
  }, [activeSheetStatement, deferredRows, enabledTargets, itemById, dataStore, effectiveDivisionId, encodableItemsForActiveSheet, manualBegCash2024, manualBegNetAssets2024]);

  const draftAuditMarkersByColKey = useMemo<Record<string, DraftAuditColumnMarker>>(() => {
    const map: Record<string, DraftAuditColumnMarker> = {};
    if (activeSheetStatement === 'position') {
      accountingVerificationByTarget.forEach((v) => {
        const issues: string[] = [];
        const rowFlags: Partial<Record<DraftAuditFlagKey, string>> = {};
        if (!v.isLooseBalanced) {
          issues.push(
            `Assets ≠ Liabilities + Equity by ₱${formatAccounting(v.absEquationDiff)}.`
          );
          rowFlags.position_equation = `Equation off by ₱${formatAccounting(v.absEquationDiff)}`;
        }
        if (v.excelAssetsVal !== null && v.assetsDiff !== null && v.assetsDiff > 1.0) {
          issues.push(
            `Computed Assets (₱${formatAccounting(v.computedAssetsSum)}) differs from sheet Total Assets (₱${formatAccounting(v.excelAssetsVal)}) by ₱${formatAccounting(v.assetsDiff)}.`
          );
          rowFlags.position_assets = `Diff vs sheet ₱${formatAccounting(v.assetsDiff)}`;
        }
        if (v.unmatchedCount > 0) {
          issues.push(`${v.unmatchedCount} included row(s) still need an official account match.`);
        }
        map[v.target.id] = {
          colKey: v.target.id,
          yearLabel: `FY ${v.target.targetYear}`,
          isHealthy: issues.length === 0,
          issues,
          rowFlags,
        };
      });
    } else if (activeSheetStatement !== 'budget_comparison') {
      otherStatementVerificationByTarget.forEach((s) => {
        map[s.target.id] = {
          colKey: s.target.id,
          yearLabel: `FY ${s.target.targetYear}`,
          isHealthy: s.isHealthy,
          issues: s.warnings,
          rowFlags: s.rowFlags,
        };
      });
    }
    return map;
  }, [activeSheetStatement, accountingVerificationByTarget, otherStatementVerificationByTarget]);

  const auditDiscrepancies = useMemo(() => {
    type DiscrepancyItem = {
      id: string;
      targetId: string;
      yearLabel: string;
      colLetter: string;
      flagKey: DraftAuditFlagKey;
      sectionLabel: string;
      scrollAnchorId: string;
      computedAmount: number;
      excelAmount: number | null;
      excelRowNumber: number | null;
      diffAmount: number;
      shortMessage: string;
      relevantSections: string[];
    };
    const list: DiscrepancyItem[] = [];

    if (activeSheetStatement === 'position') {
      accountingVerificationByTarget.forEach((v) => {
        const yearLabel = `FY ${v.target.targetYear}`;
        if (v.excelAssetsVal !== null && v.assetsDiff !== null && v.assetsDiff > 1.0) {
          list.push({
            id: `${v.target.id}::position_assets`,
            targetId: v.target.id,
            yearLabel,
            colLetter: v.target.colLetter,
            flagKey: 'position_assets',
            sectionLabel: 'Total Assets',
            scrollAnchorId: 'draft-total-assets-row',
            computedAmount: v.computedAssetsSum,
            excelAmount: v.excelAssetsVal,
            excelRowNumber: v.excelAssetsRowNumber,
            diffAmount: v.assetsDiff,
            shortMessage: `Total Assets differs from Excel by ₱${formatAccounting(v.assetsDiff)}`,
            relevantSections: ['ASSETS'],
          });
        }
        if (!v.isLooseBalanced) {
          list.push({
            id: `${v.target.id}::position_equation`,
            targetId: v.target.id,
            yearLabel,
            colLetter: v.target.colLetter,
            flagKey: 'position_equation',
            sectionLabel: 'Assets = Liabilities + Equity',
            scrollAnchorId: 'draft-total-equity-row',
            computedAmount: v.computedAssetsSum,
            excelAmount: v.computedLiabEquitySum,
            excelRowNumber: v.excelLiabEquityRowNumber,
            diffAmount: v.absEquationDiff,
            shortMessage: `Balance equation off by ₱${formatAccounting(v.absEquationDiff)}`,
            relevantSections: ['ASSETS', 'LIABILITIES', 'EQUITY'],
          });
        }
      });
    } else if (activeSheetStatement === 'performance') {
      otherStatementVerificationByTarget.forEach((s) => {
        const yearLabel = `FY ${s.target.targetYear}`;
        if (s.sheetRev !== null && Math.abs(s.sheetRev - s.revenueSum) > 1.0) {
          const diff = Math.abs(s.sheetRev - s.revenueSum);
          list.push({
            id: `${s.target.id}::perf_revenue`,
            targetId: s.target.id,
            yearLabel,
            colLetter: s.target.colLetter,
            flagKey: 'perf_revenue',
            sectionLabel: 'Total Revenue',
            scrollAnchorId: 'draft-total-revenue-row',
            computedAmount: s.revenueSum,
            excelAmount: s.sheetRev,
            excelRowNumber: s.sheetRevRowNumber,
            diffAmount: diff,
            shortMessage: `Total Revenue differs from Excel by ₱${formatAccounting(diff)}`,
            relevantSections: ['REVENUE'],
          });
        }
        if (s.sheetExp !== null && Math.abs(s.sheetExp - s.expensesSum) > 1.0) {
          const diff = Math.abs(s.sheetExp - s.expensesSum);
          list.push({
            id: `${s.target.id}::perf_expenses`,
            targetId: s.target.id,
            yearLabel,
            colLetter: s.target.colLetter,
            flagKey: 'perf_expenses',
            sectionLabel: 'Operating Expenses',
            scrollAnchorId: 'draft-total-expenses-row',
            computedAmount: s.expensesSum,
            excelAmount: s.sheetExp,
            excelRowNumber: s.sheetExpRowNumber,
            diffAmount: diff,
            shortMessage: `Operating Expenses differs from Excel by ₱${formatAccounting(diff)}`,
            relevantSections: ['EXPENSES'],
          });
        }
        if (
          s.sheetSurplus !== null &&
          Math.abs(s.sheetSurplus - s.periodSurplus) > 1.0 &&
          Math.abs(s.sheetSurplus - s.opsSurplus) > 1.0
        ) {
          const diff = Math.abs(s.sheetSurplus - s.periodSurplus);
          list.push({
            id: `${s.target.id}::perf_surplus`,
            targetId: s.target.id,
            yearLabel,
            colLetter: s.target.colLetter,
            flagKey: 'perf_surplus',
            sectionLabel: 'Surplus/(Deficit)',
            scrollAnchorId: 'draft-total-surplus-row',
            computedAmount: s.periodSurplus,
            excelAmount: s.sheetSurplus,
            excelRowNumber: s.sheetSurplusRowNumber,
            diffAmount: diff,
            shortMessage: `Surplus/(Deficit) differs from Excel by ₱${formatAccounting(diff)}`,
            relevantSections: ['REVENUE', 'EXPENSES', 'TRANSFERS', 'NON_OPERATING', 'LOSSES'],
          });
        }
      });
    } else if (activeSheetStatement === 'cash_flows') {
      otherStatementVerificationByTarget.forEach((s) => {
        const yearLabel = `FY ${s.target.targetYear}`;
        if (s.sheetNetCash !== null && Math.abs(s.sheetNetCash - s.netCashChange) > 1.0) {
          const diff = Math.abs(s.sheetNetCash - s.netCashChange);
          list.push({
            id: `${s.target.id}::cf_net_change`,
            targetId: s.target.id,
            yearLabel,
            colLetter: s.target.colLetter,
            flagKey: 'cf_net_change',
            sectionLabel: 'Increase/(Decrease) in Cash',
            scrollAnchorId: 'draft-cf-reconciliation',
            computedAmount: s.netCashChange,
            excelAmount: s.sheetNetCash,
            excelRowNumber: s.sheetNetCashRowNumber,
            diffAmount: diff,
            shortMessage: `Net Cash Change differs from Excel by ₱${formatAccounting(diff)}`,
            relevantSections: ['CASH_OPERATING', 'CASH_INVESTING', 'CASH_FINANCING'],
          });
        }
      });
    }

    return list;
  }, [activeSheetStatement, accountingVerificationByTarget, otherStatementVerificationByTarget]);

  const activeDiscrepancy = useMemo(
    () => auditDiscrepancies.find((d) => d.id === activeDiscrepancyId) || null,
    [auditDiscrepancies, activeDiscrepancyId]
  );

  useEffect(() => {
    if (activeDiscrepancyId && !activeDiscrepancy) {
      setActiveDiscrepancyId(null);
    }
  }, [activeDiscrepancyId, activeDiscrepancy]);

  useEffect(() => {
    if (!activeDiscrepancy?.excelRowNumber || isSheetPanelCollapsed) return;
    const rowId = `excel-sheet-row-${activeDiscrepancy.excelRowNumber}`;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(rowId);
      const box = document.getElementById('excel-sheet-scroll');
      if (!el || !box) return;
      const offset =
        el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2;
      box.scrollBy({ top: offset, behavior: 'smooth' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [activeDiscrepancy?.id, activeDiscrepancy?.excelRowNumber, activeAuditScrollTarget?.nonce, isSheetPanelCollapsed]);

  // After Review / Choose accounts, glide to the focused section instead of jumping
  useEffect(() => {
    if (step3ViewMode !== 'accounts' || (filterMode !== 'duplicates' && filterMode !== 'attention')) return;
    const timer = window.setTimeout(() => {
      document.getElementById('focused-review')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [step3ViewMode, filterMode]);

  const handleReviewDiscrepancy = useCallback(
    (item: (typeof auditDiscrepancies)[number]) => {
      setStep3ViewMode('draft');
      setActiveDiscrepancyId(item.id);
      setIsSheetPanelCollapsed(false);
      setActiveAuditScrollTarget({
        anchorId: item.scrollAnchorId,
        nonce: Date.now(),
      });
    },
    []
  );

  const handleInspectAuditFlag = useCallback(
    (flagKey: DraftAuditFlagKey, colKey: string) => {
      const match =
        auditDiscrepancies.find((d) => d.flagKey === flagKey && d.targetId === colKey) ||
        auditDiscrepancies.find((d) => d.flagKey === flagKey);
      if (match) {
        handleReviewDiscrepancy(match);
      }
    },
    [auditDiscrepancies, handleReviewDiscrepancy]
  );

  const detectedLabelColIndex = useMemo(() => {
    if (lineItemColOverride !== 'auto') return lineItemColOverride;
    const counts = new Map<number, number>();
    rows.forEach((r) => {
      if (r.sourceColIndex >= 0) {
        counts.set(r.sourceColIndex, (counts.get(r.sourceColIndex) || 0) + 1);
      }
    });
    let bestCol: number | null = null;
    let bestCount = 0;
    counts.forEach((cnt, col) => {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestCol = col;
      }
    });
    return bestCol;
  }, [lineItemColOverride, rows]);

  const sheetPreviewSnapshot = useMemo(() => {
    if (!workbook || !selectedSheetName) return null;
    if (!isColumnSettingsOpen && !activeDiscrepancy) {
      return null;
    }
    const sheet = workbook.Sheets[selectedSheetName];
    if (!sheet) return null;
    const pinnedCols = [
      ...(detectedLabelColIndex !== null ? [detectedLabelColIndex] : []),
      ...yearTargets.map((t) => t.colIndex),
    ];
    const maxPreviewRows = activeDiscrepancy
      ? Math.max(inspection?.totalRows || 150, 150)
      : showAllPreviewRows
      ? Math.max(startRow1Based + 60, 80)
      : Math.max(startRow1Based + 14, 28);
    return buildSheetPreviewSnapshot(sheet, pinnedCols, maxPreviewRows);
  }, [
    workbook,
    selectedSheetName,
    isColumnSettingsOpen,
    activeDiscrepancy,
    detectedLabelColIndex,
    yearTargets,
    showAllPreviewRows,
    startRow1Based,
    inspection?.totalRows,
  ]);

  // Previous / Existing Database Verification per enabled year column
  const dbComparisonEntries = useMemo(() => {
    if (activeSheetStatement === 'budget_comparison') return [];
    const newestEnabledYear = enabledTargets.reduce(
      (maxYr, t) => (Number(t.targetYear) > Number(maxYr) ? t.targetYear : maxYr),
      enabledTargets[0]?.targetYear || ''
    );

    return enabledTargets.map((target) => {
      const comparison: DatabaseTargetComparison = compareTargetAgainstDatabase(
        target,
        deferredRows,
        encodableItemsForActiveSheet,
        dataStore[target.targetYear]?.[effectiveDivisionId],
        activeSheetStatement
      );
      const isPriorComparativeYear =
        enabledTargets.length > 1 && Number(target.targetYear) < Number(newestEnabledYear);
      const defaultVerifyOnly = isPriorComparativeYear && comparison.hasExistingData;
      const overrideKey = `${target.id}::${target.targetYear}`;
      const isLocked = lockedYears.has(target.targetYear);
      const isVerifyOnly = isLocked || (verifyOnlyOverrides[overrideKey] ?? defaultVerifyOnly);

      return {
        target,
        comparison,
        isPriorComparativeYear,
        isVerifyOnly,
        isLocked,
        overrideKey,
      };
    });
  }, [enabledTargets, deferredRows, encodableItemsForActiveSheet, dataStore, effectiveDivisionId, verifyOnlyOverrides, activeSheetStatement, lockedYears]);

  const existingDbComparisons = useMemo(
    () => dbComparisonEntries.filter((entry) => entry.comparison.hasExistingData),
    [dbComparisonEntries]
  );

  const dbComparisonByTargetId = useMemo(() => {
    const map: Record<string, (typeof dbComparisonEntries)[number]> = {};
    dbComparisonEntries.forEach((entry) => {
      map[entry.target.id] = entry;
    });
    return map;
  }, [dbComparisonEntries]);

  const targetsToSave = useMemo(
    () => dbComparisonEntries.filter((e) => !e.isVerifyOnly).map((e) => e.target),
    [dbComparisonEntries]
  );

  const verifyOnlyTargets = useMemo(
    () => dbComparisonEntries.filter((e) => e.isVerifyOnly).map((e) => e.target),
    [dbComparisonEntries]
  );

  // Clean up duplicate-reclassification tracking once a row is skipped or assigned with dropdown closed
  useEffect(() => {
    if (filterMode !== 'duplicates') {
      setPendingDupPeersByRowId((prev) => (Object.keys(prev).length > 0 ? {} : prev));
      return;
    }
    setPendingDupPeersByRowId((prev) => {
      const entries = Object.entries(prev);
      if (entries.length === 0) return prev;
      let changed = false;
      const next: Record<string, string[]> = {};
      for (const [rowId, peers] of entries) {
        const r = rows.find((item) => item.rowId === rowId);
        const stillReclassifying = Boolean(
          r && r.included && (!r.selectedLineItemId || activeDropdownRowId === rowId)
        );
        if (stillReclassifying) {
          next[rowId] = peers;
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [filterMode, rows, activeDropdownRowId]);

  const activePendingDupRowIds = useMemo(() => {
    const activeIds = new Set<string>();
    if (filterMode !== 'duplicates') return activeIds;
    Object.entries(pendingDupPeersByRowId).forEach(([rowId, peers]) => {
      const r = rows.find((item) => item.rowId === rowId);
      if (r && r.included && (!r.selectedLineItemId || activeDropdownRowId === rowId)) {
        activeIds.add(rowId);
        peers.forEach((pId) => activeIds.add(pId));
      }
    });
    return activeIds;
  }, [filterMode, pendingDupPeersByRowId, rows, activeDropdownRowId]);

  const visibleRows = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterMode === 'skipped') {
        if (!(r.isSummaryRow && !r.included)) return false;
      } else if (r.isSummaryRow && !r.included) {
        return false;
      }

      if (q) {
        const selectedDef = r.selectedLineItemId ? itemById.get(r.selectedLineItemId) : undefined;
        const matchesQuery =
          r.rawName.toLowerCase().includes(q) ||
          (selectedDef && selectedDef.name.toLowerCase().includes(q)) ||
          String(r.excelRowNumber).includes(q);
        if (!matchesQuery) return false;
      }

      if (filterMode === 'attention') {
        if (!r.included) return false;
        const isNeedsAttention =
          !r.selectedLineItemId ||
          (!r.userModified &&
            r.recommendation.matchType !== 'exact' &&
            r.recommendation.matchType !== 'alias' &&
            r.recommendation.matchType !== 'normalized');
        return isNeedsAttention || duplicateLineItemIds.has(r.selectedLineItemId);
      }

      if (filterMode === 'duplicates') {
        return Boolean(
          r.included &&
            ((r.selectedLineItemId &&
              (duplicateLineItemIds.has(r.selectedLineItemId) ||
                acceptedDuplicateLineItemIds.has(r.selectedLineItemId))) ||
              activePendingDupRowIds.has(r.rowId))
        );
      }

      if (filterMode === 'matched') {
        return Boolean(r.included && r.selectedLineItemId);
      }

      return true;
    });
  }, [
    rows,
    filterMode,
    deferredSearchQuery,
    duplicateLineItemIds,
    acceptedDuplicateLineItemIds,
    activePendingDupRowIds,
    itemById,
  ]);

  const filterModeRef = useRef(filterMode);
  filterModeRef.current = filterMode;
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const duplicateInfoByRowIdRef = useRef(duplicateInfoByRowId);
  duplicateInfoByRowIdRef.current = duplicateInfoByRowId;
  const itemByIdRef = useRef(itemById);
  itemByIdRef.current = itemById;
  const manualAmountTextByKeyRef = useRef(manualAmountTextByKey);
  manualAmountTextByKeyRef.current = manualAmountTextByKey;
  // Each row gets only its own typed text, so typing in a box from the file keeps what was typed
  // (and the cursor) instead of reformatting the amount after every key. A row's map stays the
  // same object while its text is unchanged, so the other rows don't redraw.
  const rowTextCache = useRef<Map<string, Record<string, string>>>(new Map());
  const typedTextByRowId = useMemo(() => {
    const fresh = new Map<string, Record<string, string>>();
    Object.entries(manualAmountTextByKey).forEach(([key, text]) => {
      const rowId = key.slice(0, key.indexOf('::'));
      const m = fresh.get(rowId) || {};
      m[key] = text;
      fresh.set(rowId, m);
    });
    const out = new Map<string, Record<string, string>>();
    fresh.forEach((m, rowId) => {
      const prev = rowTextCache.current.get(rowId);
      const same =
        prev &&
        Object.keys(prev).length === Object.keys(m).length &&
        Object.keys(m).every((k) => prev[k] === m[k]);
      out.set(rowId, same ? prev! : m);
    });
    rowTextCache.current = out;
    return out;
  }, [manualAmountTextByKey]);

  const handleToggleRowInclude = useCallback(
    (rowId: string) => {
      setRows((prev) =>
        prev.map((r) => {
          if (r.rowId !== rowId) return r;
          const nextIncluded = !r.included;
          if (nextIncluded && r.isSummaryRow && !r.recommendation.bestItem) {
            const rec = matchLineItemWithRecommendation(
              r.rawName,
              encodableItemsForActiveSheet,
              savedAliases
            );
            const autoId = rec.bestItem && rec.confidence >= 66 ? rec.bestItem.id : '';
            return {
              ...r,
              included: true,
              recommendation: rec,
              selectedLineItemId: r.selectedLineItemId || autoId,
            };
          }
          return { ...r, included: nextIncluded };
        })
      );
    },
    [encodableItemsForActiveSheet, savedAliases]
  );

  const handleRowDropdownOpenChange = useCallback((rowId: string, open: boolean) => {
    setActiveDropdownRowId((prev) => (open ? rowId : prev === rowId ? null : prev));
    if (open && filterModeRef.current === 'duplicates') {
      const dupInfo = duplicateInfoByRowIdRef.current[rowId];
      if (dupInfo) {
        setPendingDupPeersByRowId((prev) => ({
          ...prev,
          [rowId]: dupInfo.peers.map((p) => p.rowId),
        }));
      }
    }
  }, []);

  const handleSelectRowLineItem = useCallback((rowId: string, lineItemId: string) => {
    if (!lineItemId && filterModeRef.current === 'duplicates') {
      const dupInfo = duplicateInfoByRowIdRef.current[rowId];
      if (dupInfo) {
        setPendingDupPeersByRowId((prev) => ({
          ...prev,
          [rowId]: dupInfo.peers.map((p) => p.rowId),
        }));
      }
    }
    const isManual = rowId.startsWith('manual-row-');
    const nextItemName = lineItemId ? itemByIdRef.current.get(lineItemId)?.name || '' : '';
    const currentRow = rowsRef.current.find((r) => r.rowId === rowId);
    // Remember the choice by default, unless the same name is elsewhere in the file under another account
    if (currentRow && !isManual && lineItemId) {
      const sameNameElsewhere = rowsRef.current.some(
        (r) =>
          r.rowId !== rowId &&
          r.included &&
          Boolean(currentRow.aliasKey) &&
          r.aliasKey === currentRow.aliasKey &&
          r.selectedLineItemId !== lineItemId
      );
      setRememberAliasMap((m) => ({ ...m, [rowId]: m[rowId] ?? !sameNameElsewhere }));
    }
    if (lineItemId) {
      setAcceptedDuplicateItemIds((prev) => {
        if (!prev[lineItemId]) return prev;
        const next = { ...prev };
        delete next[lineItemId];
        return next;
      });
    }
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const prevItemName = r.selectedLineItemId
          ? itemByIdRef.current.get(r.selectedLineItemId)?.name || ''
          : '';
        const shouldSyncManualLabel =
          isManual && (r.rawName.trim() === '' || r.rawName === prevItemName);
        return {
          ...r,
          rawName: shouldSyncManualLabel ? nextItemName : r.rawName,
          cleanedName: shouldSyncManualLabel ? nextItemName : r.cleanedName,
          selectedLineItemId: lineItemId,
          included: lineItemId ? true : r.included,
          userModified: true,
        };
      })
    );
  }, []);

  const handleToggleRememberAlias = useCallback((rowId: string, checked?: boolean) => {
    setRememberAliasMap(({ [rowId]: _old, ...others }) =>
      checked === undefined ? others : { ...others, [rowId]: checked }
    );
  }, []);

  const handleToggleExpandAgg = useCallback((rowId: string) => {
    setExpandedAggRowIds((prev) => ({
      ...prev,
      [rowId]: !prev[rowId],
    }));
  }, []);

  const handleShowDuplicatesFilter = useCallback(() => {
    setFilterMode('duplicates');
  }, []);

  const handleAcceptDuplicateGroup = useCallback((lineItemId: string) => {
    setAcceptedDuplicateItemIds((prev) => ({
      ...prev,
      [lineItemId]: true,
    }));
  }, []);

  const handleUnacceptDuplicateGroup = useCallback((lineItemId: string) => {
    setAcceptedDuplicateItemIds((prev) => {
      if (!prev[lineItemId]) return prev;
      const next = { ...prev };
      delete next[lineItemId];
      return next;
    });
  }, []);

  const handleAcceptAllDuplicateGroups = useCallback(() => {
    if (duplicateGroups.length === 0) return;
    setAcceptedDuplicateItemIds((prev) => {
      const next = { ...prev };
      duplicateGroups.forEach((g) => {
        next[g.lineItemId] = true;
      });
      return next;
    });
  }, [duplicateGroups]);

  const handleAddManualRow = () => {
    const newRowId = `manual-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const initialAmounts: Record<string, number | null> = {};
    yearTargets.forEach((t) => {
      initialAmounts[t.id] = null;
    });

    const newRow: ExtractedPositionRow = {
      rowId: newRowId,
      excelRowNumber: 0,
      rawName: '',
      cleanedName: '',
      sourceColIndex: -1,
      sourceColLetter: '',
      amountsByTargetId: initialAmounts,
      isSummaryRow: false,
      included: true,
      selectedLineItemId: '',
      recommendation: { bestItem: null, confidence: 0, matchType: 'none', alternatives: [] },
      userModified: true,
    };

    setRows((prev) => [...prev, newRow]);
    setStep3ViewMode('accounts');
    if (filterMode === 'matched' || filterMode === 'skipped' || filterMode === 'duplicates') {
      setFilterMode('all');
    }
    if (rowSearchQuery) {
      setRowSearchQuery('');
    }
    setHighlightedRowId(newRowId);
    window.setTimeout(() => {
      const el = document.getElementById(`import-row-${newRowId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    window.setTimeout(() => {
      setHighlightedRowId((prev) => (prev === newRowId ? null : prev));
    }, 2000);
  };

  const handleRemoveManualRow = useCallback((rowId: string) => {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
    setManualAmountTextByKey((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith(`${rowId}::`)) delete next[k];
      });
      return next;
    });
  }, []);

  const handleUpdateManualRowName = useCallback((rowId: string, value: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.rowId === rowId ? { ...r, rawName: value, cleanedName: value.trim() } : r
      )
    );
  }, []);

  const handleUpdateManualRowAmount = useCallback(
    (rowId: string, targetId: string, rawInput: string) => {
      const cellKey = `${rowId}::${targetId}`;
      setManualAmountTextByKey((prev) => ({ ...prev, [cellKey]: rawInput }));
      const parsedVal = rawInput.trim() === '' ? null : parseNumberInput(rawInput);
      setRows((prev) =>
        prev.map((r) => {
          if (r.rowId !== rowId) return r;
          const isUploaded = !r.rowId.startsWith('manual-row-');
          const keepOriginal =
            isUploaded && !(r.originalAmountsByTargetId && targetId in r.originalAmountsByTargetId);
          return {
            ...r,
            amountsByTargetId: {
              ...r.amountsByTargetId,
              [targetId]: parsedVal,
            },
            originalAmountsByTargetId: keepOriginal
              ? { ...(r.originalAmountsByTargetId || {}), [targetId]: r.amountsByTargetId[targetId] ?? null }
              : r.originalAmountsByTargetId,
          };
        })
      );
    },
    []
  );

  /**
   * Sub-accounts found in the file (e.g. CNA, PEI, PBB under Other Bonuses and Allowances):
   * combine them into the parent account, or keep them separate.
   */
  const handleSetSubAccountsCombined = useCallback((parentItemId: string, combine: boolean) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.subAccountOf?.parentItemId !== parentItemId) return r;
        const ownId = r.recommendation.bestItem?.id || r.selectedLineItemId;
        return { ...r, selectedLineItemId: combine ? parentItemId : ownId, userModified: true };
      })
    );
    setAcceptedDuplicateItemIds((prev) => {
      const next = { ...prev };
      if (combine) next[parentItemId] = true;
      else delete next[parentItemId];
      return next;
    });
  }, []);

  /* ---- Typing amounts straight on the statement preview ---- */
  const includedRowsByItemId = useMemo(() => {
    const map = new Map<string, ExtractedPositionRow[]>();
    rows.forEach((r) => {
      if (!r.included || !r.selectedLineItemId) return;
      const list = map.get(r.selectedLineItemId) || [];
      list.push(r);
      map.set(r.selectedLineItemId, list);
    });
    return map;
  }, [rows]);

  const getStatementAmountSource = useCallback(
    (lineItemId: string, targetId: string, shownValue: number) => {
      const matches = includedRowsByItemId.get(lineItemId) || [];
      if (matches.length > 1) {
        return {
          editable: false,
          value: null,
          changed: false,
          reason: 'This amount comes from more than one row of your file. Change it in Edit accounts & amounts.',
        };
      }
      if (matches.length === 1) {
        const r = matches[0];
        return {
          editable: true,
          value: r.amountsByTargetId[targetId] ?? null,
          changed: Boolean(r.originalAmountsByTargetId && targetId in r.originalAmountsByTargetId),
        };
      }
      if (Math.abs(shownValue) >= 0.005) {
        return {
          editable: false,
          value: null,
          changed: false,
          reason: 'This amount is added up from other accounts. Change those accounts instead.',
        };
      }
      return { editable: true, value: null, changed: false };
    },
    [includedRowsByItemId]
  );

  const handleEditStatementAmount = useCallback(
    (lineItemId: string, targetId: string, rawInput: string, accountName: string) => {
      const matches = includedRowsByItemId.get(lineItemId) || [];
      const parsed = rawInput.trim() === '' ? null : parseNumberInput(rawInput);
      if (matches.length === 1) {
        const r = matches[0];
        if ((r.amountsByTargetId[targetId] ?? null) === parsed) return;
        handleUpdateManualRowAmount(r.rowId, targetId, parsed == null ? '' : formatAccounting(parsed));
        return;
      }
      if (matches.length > 1 || parsed == null || Math.abs(parsed) < 0.005) return;
      // An account that isn't in the file yet: add it as a new line with this amount
      const amounts: Record<string, number | null> = {};
      yearTargets.forEach((t) => {
        amounts[t.id] = t.id === targetId ? parsed : null;
      });
      setRows((prev) => [
        ...prev,
        {
          rowId: `manual-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          excelRowNumber: 0,
          rawName: accountName,
          cleanedName: accountName,
          sourceColIndex: -1,
          sourceColLetter: '',
          amountsByTargetId: amounts,
          isSummaryRow: false,
          included: true,
          selectedLineItemId: lineItemId,
          recommendation: { bestItem: null, confidence: 0, matchType: 'none', alternatives: [] },
          userModified: true,
        },
      ]);
    },
    [includedRowsByItemId, yearTargets, handleUpdateManualRowAmount]
  );

  // Breaking down a combined (aggregated) depreciation amount before saving: Region VI app only for now
  const [breakDownTargetId, setBreakDownTargetId] = useState<string | null>(null);
  /** The amounts of this upload for one year column, by account. */
  const uploadAmountsForTarget = useCallback(
    (targetId: string) => {
      const out: { [lineItemId: string]: number } = {};
      includedRowsByItemId.forEach((list, lineItemId) => {
        out[lineItemId] = list.reduce((sum, r) => sum + (r.amountsByTargetId[targetId] ?? 0), 0);
      });
      return out;
    },
    [includedRowsByItemId]
  );
  const breakDownYears = useMemo(() => {
    if (IS_FUNDS_APP || activeSheetStatement !== 'position') return [];
    return enabledTargets
      .filter((t) => Math.abs(uploadAmountsForTarget(t.id)[AGGREGATED_ACCUMULATED_DEPRECIATION_ID] || 0) >= 0.005)
      .map((t) => ({ targetId: t.id, year: t.targetYear }));
  }, [enabledTargets, uploadAmountsForTarget, activeSheetStatement]);
  const handleSaveBreakDown = useCallback(
    (targetId: string, entries: { lineItemId: string; amount: number }[]) => {
      const current = uploadAmountsForTarget(targetId);
      const nameOf = (id: string) => (allLineItems || encodableItems).find((i) => i.id === id)?.name || id;
      entries.forEach(({ lineItemId, amount }) => {
        const matches = includedRowsByItemId.get(lineItemId) || [];
        if (lineItemId === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
          // The combined line is now placed in the accounts: clear it in every row it came from
          matches.forEach((r) => handleUpdateManualRowAmount(r.rowId, targetId, ''));
          return;
        }
        const add = Math.round((amount - (current[lineItemId] || 0)) * 100) / 100;
        if (Math.abs(add) < 0.005) return;
        if (matches.length === 1) {
          const r = matches[0];
          const next = Math.round(((r.amountsByTargetId[targetId] ?? 0) + add) * 100) / 100;
          handleUpdateManualRowAmount(r.rowId, targetId, formatAccounting(next));
          return;
        }
        // Not in the file (or in several rows): add the placed amount as a new line
        const amounts: Record<string, number | null> = {};
        yearTargets.forEach((t) => {
          amounts[t.id] = t.id === targetId ? add : null;
        });
        setRows((prev) => [
          ...prev,
          {
            rowId: `manual-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            excelRowNumber: 0,
            rawName: nameOf(lineItemId),
            cleanedName: nameOf(lineItemId),
            sourceColIndex: -1,
            sourceColLetter: '',
            amountsByTargetId: amounts,
            isSummaryRow: false,
            included: true,
            selectedLineItemId: lineItemId,
            recommendation: { bestItem: null, confidence: 0, matchType: 'none', alternatives: [] },
            userModified: true,
          },
        ]);
      });
    },
    [uploadAmountsForTarget, includedRowsByItemId, handleUpdateManualRowAmount, yearTargets, allLineItems, encodableItems]
  );

  /** Put an uploaded amount back to the value read from Excel. */
  const handleResetRowAmount = useCallback((rowId: string, targetId: string) => {
    const cellKey = `${rowId}::${targetId}`;
    setManualAmountTextByKey((prev) => {
      if (!(cellKey in prev)) return prev;
      const next = { ...prev };
      delete next[cellKey];
      return next;
    });
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId || !r.originalAmountsByTargetId || !(targetId in r.originalAmountsByTargetId)) return r;
        const { [targetId]: original, ...restOriginals } = r.originalAmountsByTargetId;
        return {
          ...r,
          amountsByTargetId: { ...r.amountsByTargetId, [targetId]: original ?? null },
          originalAmountsByTargetId: restOriginals,
        };
      })
    );
  }, []);

  const handleBlurManualRowAmount = useCallback((rowId: string, targetId: string) => {
    const cellKey = `${rowId}::${targetId}`;
    const raw = manualAmountTextByKeyRef.current[cellKey];
    if (raw === undefined) return;
    if (raw.trim() === '') {
      setManualAmountTextByKey((prev) => {
        const next = { ...prev };
        delete next[cellKey];
        return next;
      });
      return;
    }
    const parsed = parseNumberInput(raw);
    setManualAmountTextByKey((prev) => ({
      ...prev,
      [cellKey]: Math.abs(parsed) >= 0.005 ? formatAccounting(parsed) : '',
    }));
  }, []);

  const handleToggleTargetEnabled = (targetId: string) => {
    setYearTargets((prev) =>
      prev.map((t) => (t.id === targetId ? { ...t, enabled: !t.enabled } : t))
    );
  };

  const handleChangeTargetYear = (targetId: string, year: string) => {
    setYearTargets((prev) =>
      prev.map((t) => (t.id === targetId ? { ...t, targetYear: year } : t))
    );
  };

  const handleChangeTargetCol = (targetId: string, colIndex: number) => {
    const colMeta = inspection?.candidateColumns.find((c) => c.colIndex === colIndex);
    setYearTargets((prev) =>
      prev.map((t) =>
        t.id === targetId
          ? {
              ...t,
              colIndex,
              colLetter: colMeta?.colLetter || t.colLetter,
              headerText: colMeta?.groupLabel
                ? `${colMeta.groupLabel} · ${colMeta.headerSample || `Column ${colMeta.colLetter}`}`
                : colMeta?.headerSample || `Column ${colMeta?.colLetter || ''}`,
            }
          : t
      )
    );
  };

  const handleRemoveColumnTarget = (targetId: string) => {
    setYearTargets((prev) => (prev.length > 1 ? prev.filter((t) => t.id !== targetId) : prev));
  };

  const handleAddExtraColumnTarget = () => {
    if (!inspection) return;
    const usedCols = new Set(yearTargets.map((t) => t.colIndex));
    const nextCol =
      inspection.candidateColumns.find((c) => !c.isHidden && c.colIndex >= 1 && !usedCols.has(c.colIndex) && c.hasNumbers) ||
      inspection.candidateColumns.find((c) => c.colIndex >= 1 && !usedCols.has(c.colIndex) && c.hasNumbers) ||
      inspection.candidateColumns.find((c) => !usedCols.has(c.colIndex));
    if (!nextCol) return;

    const usedYears = new Set(yearTargets.map((t) => t.targetYear));
    const suggestedYr = !usedYears.has(selectedYear)
      ? selectedYear
      : !usedYears.has(comparativeYear)
      ? comparativeYear
      : selectedYear;

    setYearTargets((prev) => [
      ...prev,
      {
        id: `col-${nextCol.colIndex}-${Date.now()}`,
        colIndex: nextCol.colIndex,
        colLetter: nextCol.colLetter,
        targetYear: suggestedYr,
        headerText: nextCol.groupLabel
          ? `${nextCol.groupLabel} · ${nextCol.headerSample || `Column ${nextCol.colLetter}`}`
          : nextCol.headerSample || `Column ${nextCol.colLetter}`,
        enabled: true,
      },
    ]);
  };

  const commitRememberedAliases = () => {
    if (activeSheetStatement === 'budget_comparison') return;
    let updatedAliases = savedAliases;
    rows.forEach((r) => {
      if (r.included && r.selectedLineItemId && rememberAliasMap[r.rowId]) {
        updatedAliases = savePositionAlias(r.rawName, r.selectedLineItemId, activeSheetStatement, r.aliasKey);
      }
    });
    setSavedAliases(updatedAliases);
  };

  const handleTransferMiscIncome = useCallback(
    (direction: 'to_non_op' | 'to_revenue', targetColIds?: string[]) => {
      if (activeSheetStatement !== 'performance') return;
      const revMiscItem =
        encodableItemsForActiveSheet.find((i) => i.id === 'perf-rev-misc') ||
        encodableItemsForActiveSheet.find(
          (i) =>
            i.section === 'REVENUE' &&
            i.name.trim().toLowerCase() === 'miscellaneous income'
        );
      const nonOpMiscItem =
        encodableItemsForActiveSheet.find((i) => i.id === 'perf-nonop-sale-misc') ||
        encodableItemsForActiveSheet.find(
          (i) =>
            i.section === 'NON_OPERATING' &&
            i.name.trim().toLowerCase() === 'miscellaneous income'
        );
      if (!revMiscItem || !nonOpMiscItem) return;

      const sourceId = direction === 'to_non_op' ? revMiscItem.id : nonOpMiscItem.id;
      const targetId = direction === 'to_non_op' ? nonOpMiscItem.id : revMiscItem.id;

      const activeColIds =
        targetColIds && targetColIds.length > 0
          ? targetColIds
          : enabledTargets.map((t) => t.id);
      if (activeColIds.length === 0) return;

      const selectedColSet = new Set(activeColIds);
      const enabledColSet = new Set(enabledTargets.map((t) => t.id));
      const hasAmount = (val: number | null | undefined) =>
        val !== null && val !== undefined && Math.abs(val) >= 0.005;

      const currentRows = rowsRef.current;
      const nextRows: ExtractedPositionRow[] = currentRows.map((r) => ({
        ...r,
        amountsByTargetId: { ...r.amountsByTargetId },
      }));
      const rowIdsToDrop = new Set<string>();
      const newSplitRows: ExtractedPositionRow[] = [];
      const manualTextUpdates: { key: string; value?: string }[] = [];
      let movedSomething = false;

      nextRows.forEach((r) => {
        if (r.selectedLineItemId !== sourceId) return;

        const colsToMove = activeColIds.filter((colId) =>
          hasAmount(r.amountsByTargetId[colId])
        );
        if (colsToMove.length === 0) return;

        movedSomething = true;

        const remainingEnabledCols = Array.from(enabledColSet).filter(
          (colId) => !selectedColSet.has(colId) && hasAmount(r.amountsByTargetId[colId])
        );

        const movedAmounts: Record<string, number | null> = {};
        colsToMove.forEach((colId) => {
          movedAmounts[colId] = r.amountsByTargetId[colId] ?? null;
        });

        const mergeCandidate =
          nextRows.find(
            (cand) =>
              !rowIdsToDrop.has(cand.rowId) &&
              cand.selectedLineItemId === targetId &&
              cand.included === r.included &&
              colsToMove.every((colId) => !hasAmount(cand.amountsByTargetId[colId]))
          ) ||
          newSplitRows.find(
            (cand) =>
              cand.selectedLineItemId === targetId &&
              cand.included === r.included &&
              colsToMove.every((colId) => !hasAmount(cand.amountsByTargetId[colId]))
          );

        if (remainingEnabledCols.length > 0) {
          colsToMove.forEach((colId) => {
            r.amountsByTargetId[colId] = null;
            manualTextUpdates.push({ key: `${r.rowId}::${colId}` });
          });
          r.userModified = true;

          if (mergeCandidate) {
            colsToMove.forEach((colId) => {
              mergeCandidate.amountsByTargetId[colId] = movedAmounts[colId];
              if (mergeCandidate.rowId.startsWith('manual-row-')) {
                const origManualText = manualTextUpdates.length
                  ? manualAmountTextByKeyRef.current[`${r.rowId}::${colId}`]
                  : undefined;
                if (origManualText !== undefined) {
                  manualTextUpdates.push({
                    key: `${mergeCandidate.rowId}::${colId}`,
                    value: origManualText,
                  });
                }
              }
            });
            mergeCandidate.userModified = true;
          } else {
            const splitRowId = `${r.rowId}::split::${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 6)}`;
            if (r.rowId.startsWith('manual-row-')) {
              colsToMove.forEach((colId) => {
                const origManualText =
                  manualAmountTextByKeyRef.current[`${r.rowId}::${colId}`];
                if (origManualText !== undefined) {
                  manualTextUpdates.push({
                    key: `${splitRowId}::${colId}`,
                    value: origManualText,
                  });
                }
              });
            }
            newSplitRows.push({
              ...r,
              rowId: splitRowId,
              selectedLineItemId: targetId,
              amountsByTargetId: { ...movedAmounts },
              aggregationBreakdown: undefined,
              aggregationNote: undefined,
              userModified: true,
            });
          }
        } else {
          if (mergeCandidate) {
            colsToMove.forEach((colId) => {
              mergeCandidate.amountsByTargetId[colId] = movedAmounts[colId];
              manualTextUpdates.push({ key: `${r.rowId}::${colId}` });
            });
            mergeCandidate.userModified = true;
            rowIdsToDrop.add(r.rowId);
          } else {
            r.selectedLineItemId = targetId;
            r.userModified = true;
          }
        }
      });

      if (!movedSomething) return;

      const finalRows = [
        ...nextRows.filter((r) => !rowIdsToDrop.has(r.rowId)),
        ...newSplitRows,
      ];

      const targetIncludedCount = finalRows.filter(
        (r) => r.included && r.selectedLineItemId === targetId
      ).length;

      setRows(finalRows);
      if (manualTextUpdates.length > 0) {
        setManualAmountTextByKey((prev) => {
          const next = { ...prev };
          let changed = false;
          manualTextUpdates.forEach(({ key, value }) => {
            if (value === undefined) {
              if (key in next) {
                delete next[key];
                changed = true;
              }
            } else if (next[key] !== value) {
              next[key] = value;
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      }
      if (targetIncludedCount > 1) {
        setAcceptedDuplicateItemIds((prev) => ({
          ...prev,
          [targetId]: true,
        }));
      }
    },
    [activeSheetStatement, encodableItemsForActiveSheet, enabledTargets]
  );

  // Workbook Sheet Plan Helpers (Typo Confirmation, Include Toggle, Statement Reassignment)
  const handleConfirmSheetTypo = (sheetName: string, overrideStmt?: StatementType) => {
    setSheetPlans((prev) =>
      prev.map((p) => {
        if (p.classification.sheetName !== sheetName) return p;
        const nextStmt = overrideStmt ?? p.targetStatement;
        if (overrideStmt && overrideStmt !== p.targetStatement) {
          delete sheetCacheRef.current[sheetName];
        }
        return {
          ...p,
          targetStatement: nextStmt,
          included: Boolean(nextStmt),
          typoConfirmed: true,
        };
      })
    );
  };

  const handleToggleSheetPlanIncluded = (sheetName: string) => {
    setSheetPlans((prev) => {
      const next = prev.map((p) => {
        if (p.classification.sheetName !== sheetName) return p;
        const nextIncluded = !p.included;
        const nextStmt =
          nextIncluded && !p.targetStatement
            ? p.classification.statementType || statementType
            : p.targetStatement;
        return {
          ...p,
          included: nextIncluded,
          targetStatement: nextStmt,
        };
      });
      if (sheetName === selectedSheetName) {
        const currentUpdated = next.find((p) => p.classification.sheetName === sheetName);
        if (currentUpdated && !currentUpdated.included) {
          const firstRemaining = next.find((p) => p.included && p.targetStatement);
          if (firstRemaining) {
            persistCurrentSheetToCache();
            setSelectedSheetName(firstRemaining.classification.sheetName);
          }
        }
      }
      return next;
    });
  };

  const handleChangeSheetTargetStatement = (sheetName: string, rawStmt: string) => {
    const nextStmt = rawStmt ? (rawStmt as StatementType) : null;
    delete sheetCacheRef.current[sheetName];
    setSheetPlans((prev) =>
      prev.map((p) => {
        if (p.classification.sheetName !== sheetName) return p;
        return {
          ...p,
          targetStatement: nextStmt,
          included: Boolean(nextStmt),
          typoConfirmed: true,
        };
      })
    );
  };

  // SCBAA (Budget Comparison) row & summary state
  const budgetLiveSummary = useMemo(() => {
    const rowById = new Map<string, ExtractedBudgetComparisonRow>();
    budgetRows.forEach((r) => {
      if (r.included && !r.isSummaryRow && r.selectedRowId) {
        rowById.set(r.selectedRowId, r);
      }
    });

    const buildSection = (group: 'RECEIPTS' | 'PAYMENTS') => {
      const sectionRows = BUDGET_COMPARISON_ROWS.filter((d) => d.group === group).map((def) => {
        const row = rowById.get(def.id);
        const original = row?.original ?? 0;
        const final = row?.final ?? 0;
        const actual = row?.actual ?? 0;
        const difference = Math.round((final - actual) * 100) / 100;
        return {
          ...def,
          note: row?.note ?? '',
          original,
          final,
          actual,
          difference,
          rawOriginal: row?.original ?? null,
          rawFinal: row?.final ?? null,
          rawActual: row?.actual ?? null,
        };
      });

      const original = Math.round(sectionRows.reduce((s, r) => s + r.original, 0) * 100) / 100;
      const final = Math.round(sectionRows.reduce((s, r) => s + r.final, 0) * 100) / 100;
      const actual = Math.round(sectionRows.reduce((s, r) => s + r.actual, 0) * 100) / 100;
      const difference = Math.round((final - actual) * 100) / 100;

      return {
        rows: sectionRows,
        totals: { original, final, actual, difference },
      };
    };

    const receiptsSection = buildSection('RECEIPTS');
    const paymentsSection = buildSection('PAYMENTS');
    const totalReceipts = receiptsSection.totals;
    const totalPayments = paymentsSection.totals;

    return {
      receipts: receiptsSection.rows,
      payments: paymentsSection.rows,
      totalReceipts,
      totalPayments,
      net: {
        original: Math.round((totalReceipts.original - totalPayments.original) * 100) / 100,
        final: Math.round((totalReceipts.final - totalPayments.final) * 100) / 100,
        actual: Math.round((totalReceipts.actual - totalPayments.actual) * 100) / 100,
        difference: Math.round((totalReceipts.difference - totalPayments.difference) * 100) / 100,
      },
    };
  }, [budgetRows]);

  const budgetIncludedCount = useMemo(
    () =>
      budgetRows.filter(
        (r) =>
          r.included &&
          !r.isSummaryRow &&
          Boolean(r.selectedRowId) &&
          ((r.original !== null && Math.abs(r.original) >= 0.005) ||
            (r.final !== null && Math.abs(r.final) >= 0.005) ||
            (r.actual !== null && Math.abs(r.actual) >= 0.005) ||
            r.note.trim() !== '')
      ).length,
    [budgetRows]
  );

  const unmatchedBudgetRows = useMemo(
    () =>
      budgetRows.filter(
        (r) =>
          !r.isSummaryRow &&
          !r.selectedRowId &&
          (r.original !== null || r.final !== null || r.actual !== null)
      ),
    [budgetRows]
  );

  const handleAssignUnmatchedBudgetRow = (unmatchedRowId: string, officialRowId: string) => {
    if (!officialRowId) return;
    setBudgetRows((prev) => {
      const source = prev.find((r) => r.rowId === unmatchedRowId);
      if (!source) return prev;
      const addVal = (a: number | null, b: number | null): number | null => {
        if (a === null && b === null) return null;
        return Math.round(((a || 0) + (b || 0)) * 100) / 100;
      };
      return prev
        .filter((r) => r.rowId !== unmatchedRowId)
        .map((r) => {
          if (r.rowId !== officialRowId) return r;
          const mergedNote = [r.note.trim(), source.note.trim()].filter(Boolean).join(', ');
          return {
            ...r,
            included: true,
            note: mergedNote,
            original: addVal(r.original, source.original),
            final: addVal(r.final, source.final),
            actual: addVal(r.actual, source.actual),
          };
        });
    });
    setBudgetManualTextByKey((prev) => {
      const next = { ...prev };
      delete next[`${officialRowId}::original`];
      delete next[`${officialRowId}::final`];
      delete next[`${officialRowId}::actual`];
      return next;
    });
  };

  const handleDismissUnmatchedBudgetRow = (unmatchedRowId: string) => {
    setBudgetRows((prev) => prev.filter((r) => r.rowId !== unmatchedRowId));
  };

  const handleUpdateBudgetRowNote = (rowId: string, note: string) => {
    setBudgetRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, note } : r)));
  };

  const handleUpdateBudgetRowAmount = (
    rowId: string,
    col: 'original' | 'final' | 'actual',
    rawInput: string
  ) => {
    const key = `${rowId}::${col}`;
    setBudgetManualTextByKey((prev) => ({ ...prev, [key]: rawInput }));
    const val = rawInput.trim() === '' ? null : parseNumberInput(rawInput);
    setBudgetRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, [col]: val } : r)));
  };

  const handleBlurBudgetRowAmount = (
    rowId: string,
    col: 'original' | 'final' | 'actual'
  ) => {
    const key = `${rowId}::${col}`;
    const raw = budgetManualTextByKey[key];
    if (raw === undefined) return;
    if (raw.trim() === '') {
      setBudgetManualTextByKey((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      return;
    }
    const parsed = parseNumberInput(raw);
    setBudgetManualTextByKey((prev) => ({
      ...prev,
      [key]: Math.abs(parsed) >= 0.005 ? formatAccounting(parsed) : '',
    }));
  };

  const focusBudgetCell = (rowIndex: number, col: 'original' | 'final' | 'actual') => {
    const targetRow = BUDGET_COMPARISON_ROWS[rowIndex];
    if (!targetRow) return;
    const el = budgetInputRefs.current[`${targetRow.id}::${col}`];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleBudgetNumericKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowId: string,
    col: 'original' | 'final' | 'actual'
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const rowIdx = BUDGET_COMPARISON_ROWS.findIndex((r) => r.id === rowId);
      if (rowIdx < 0) return;
      if (col === 'original') {
        focusBudgetCell(rowIdx, 'final');
      } else if (col === 'final') {
        focusBudgetCell(rowIdx, 'actual');
      } else if (rowIdx + 1 < BUDGET_COMPARISON_ROWS.length) {
        focusBudgetCell(rowIdx + 1, 'original');
      }
    }
  };

  const handleStageTargetToBatch = (
    target: YearImportColumnTarget,
    divisionIdOverride?: string
  ) => {
    if (activeSheetStatement === 'budget_comparison' || unconfirmedTypoPlans.length > 0) return;
    const resolvedDivisionId = divisionIdOverride || effectiveDivisionId;
    commitRememberedAliases();
    const stagedPayload: {
      lineItemId: string;
      rawText: string;
      amount: string;
      aggregationRecord?: DivisionAggregationRecord;
    }[] = [];

    const matchedBucketByItemId = new Map<
      string,
      {
        itemDef: LineItemDefinition;
        totalAmount: number;
        rows: { row: ExtractedPositionRow; amount: number; aggRec?: DivisionAggregationRecord }[];
      }
    >();

    let stagedBegCash2024 = false;
    let stagedBegNa2024 = false;

    rows.forEach((r) => {
      if (!r.included) return;
      if (
        (activeSheetStatement === 'cash_flows' &&
          r.selectedLineItemId === 'cf-sum-beg-cash' &&
          target.targetYear !== '2024') ||
        (activeSheetStatement === 'net_assets' &&
          r.selectedLineItemId === 'na-beg-balance' &&
          target.targetYear !== '2024')
      ) {
        return;
      }
      const amt = r.amountsByTargetId[target.id];
      const isManualOverride2024BegCash =
        activeSheetStatement === 'cash_flows' &&
        target.targetYear === '2024' &&
        r.selectedLineItemId === 'cf-sum-beg-cash' &&
        manualBegCash2024 !== null;
      const isManualOverride2024BegNa =
        activeSheetStatement === 'net_assets' &&
        target.targetYear === '2024' &&
        r.selectedLineItemId === 'na-beg-balance' &&
        manualBegNetAssets2024 !== null;
      if (
        !isManualOverride2024BegCash &&
        !isManualOverride2024BegNa &&
        (amt === null || amt === undefined || Math.abs(amt) < 0.005)
      ) {
        return;
      }
      const itemDef = r.selectedLineItemId ? itemById.get(r.selectedLineItemId) : undefined;
      const effectiveAmt = isManualOverride2024BegCash
        ? manualBegCash2024!
        : isManualOverride2024BegNa
        ? manualBegNetAssets2024!
        : (amt ?? 0);
      const normalizedAmt = itemDef?.isContra ? Math.abs(effectiveAmt) : effectiveAmt;
      const aggRec =
        itemDef && r.aggregationBreakdown
          ? buildDivisionAggregationRecordForTarget(r, target.id, itemDef, fileName) || undefined
          : undefined;
      if (itemDef?.id === 'cf-sum-beg-cash') {
        stagedBegCash2024 = true;
      }
      if (itemDef?.id === 'na-beg-balance') {
        stagedBegNa2024 = true;
      }

      if (itemDef) {
        const existingBucket = matchedBucketByItemId.get(itemDef.id);
        if (existingBucket) {
          existingBucket.totalAmount =
            Math.round((existingBucket.totalAmount + normalizedAmt) * 10000) / 10000;
          existingBucket.rows.push({ row: r, amount: normalizedAmt, aggRec });
        } else {
          matchedBucketByItemId.set(itemDef.id, {
            itemDef,
            totalAmount: normalizedAmt,
            rows: [{ row: r, amount: normalizedAmt, aggRec }],
          });
        }
      } else {
        stagedPayload.push({
          lineItemId: '',
          rawText: r.rawName,
          amount: formatAccounting(normalizedAmt),
        });
      }
    });

    matchedBucketByItemId.forEach(({ itemDef, totalAmount, rows: contributingRows }) => {
      let combinedAggRecord: DivisionAggregationRecord | undefined;
      if (contributingRows.length > 1) {
        const components = contributingRows.flatMap(({ row, amount, aggRec }) => {
          if (aggRec && aggRec.components.length > 0) {
            return aggRec.components;
          }
          return [
            {
              label: row.cleanedName || row.rawName,
              amount: Math.round(amount * 10000) / 10000,
              isParentOriginal: false,
              excelRowNumber: row.excelRowNumber,
            },
          ];
        });
        const rowRefs = contributingRows
          .map(({ row }) =>
            row.rowId.startsWith('manual-row-')
              ? row.cleanedName || row.rawName || 'Manual Line'
              : `${row.cleanedName || row.rawName} (Row ${row.excelRowNumber})`
          )
          .join(' + ');
        const wasAcceptedDup = Boolean(acceptedDuplicateItemIds[itemDef.id]);
        combinedAggRecord = {
          lineItemId: itemDef.id,
          lineItemName: itemDef.name,
          wasAggregated: true,
          aggregationReason: 'duplicate_entries',
          aggregationNote: wasAcceptedDup
            ? `Aggregated because duplicate entries were accepted (${rowRefs}).`
            : `Aggregated from ${contributingRows.length} duplicate entries mapped to ${itemDef.name} (${rowRefs}).`,
          totalAmount: Math.round(totalAmount * 10000) / 10000,
          parentOriginalAmount: 0,
          components,
          sourceFileName: fileName,
          updatedAt: new Date().toISOString(),
        };
      } else {
        combinedAggRecord = contributingRows[0]?.aggRec;
      }

      stagedPayload.push({
        lineItemId: itemDef.id,
        rawText: itemDef.name,
        amount: formatAccounting(totalAmount),
        aggregationRecord: combinedAggRecord,
      });
    });

    if (
      activeSheetStatement === 'cash_flows' &&
      target.targetYear === '2024' &&
      manualBegCash2024 !== null &&
      !stagedBegCash2024
    ) {
      const begDef = itemById.get('cf-sum-beg-cash');
      stagedPayload.push({
        lineItemId: 'cf-sum-beg-cash',
        rawText: begDef ? begDef.name : 'Cash and Cash Equivalents, January 1',
        amount: formatAccounting(manualBegCash2024),
      });
    }

    if (
      activeSheetStatement === 'net_assets' &&
      target.targetYear === '2024' &&
      manualBegNetAssets2024 !== null &&
      !stagedBegNa2024
    ) {
      const begDef = itemById.get('na-beg-balance');
      stagedPayload.push({
        lineItemId: 'na-beg-balance',
        rawText: begDef ? begDef.name : 'Balance at January 1',
        amount: formatAccounting(manualBegNetAssets2024),
      });
    }

    onStageToBatch(target.targetYear, stagedPayload, activeSheetStatement, resolvedDivisionId);
    onClose();
  };

  const handleSaveAllIncludedSheets = (divisionIdOverride?: string) => {
    if (!workbook || unconfirmedTypoPlans.length > 0 || includedPlans.length === 0) return;
    const resolvedDivisionId = divisionIdOverride || effectiveDivisionId;
    commitRememberedAliases();

    // Build complete snapshot combining cached sheets + currently active sheet state
    const snapshotBySheet: Record<string, CachedSheetReviewState> = {
      ...sheetCacheRef.current,
    };
    if (
      selectedSheetName &&
      inspectedTarget &&
      inspectedTarget.sheetName === selectedSheetName
    ) {
      snapshotBySheet[selectedSheetName] = {
        targetStatement: inspectedTarget.statementType,
        inspection,
        yearTargets,
        startRow1Based,
        lineItemColOverride,
        rows,
        rememberAliasMap,
        acceptedDuplicateItemIds,
        verifyOnlyOverrides,
        manualBegCash2024,
        manualBegNetAssets2024,
        manualAmountTextByKey,
        budgetInspection,
        budgetYear,
        budgetRows,
        budgetManualTextByKey,
      };
    }

    const allSaveItems: MultiStatementSaveItem[] = [];
    const unmatchedByStatement: Partial<
      Record<StatementType, { lineItemId: string; rawText: string; amount: string }[]>
    > = {};

    includedPlans.forEach((plan) => {
      const sName = plan.classification.sheetName;
      const targetStmt = plan.targetStatement;
      if (!targetStmt) return;
      const sheet = workbook.Sheets[sName];
      if (!sheet) return;

      const cached = snapshotBySheet[sName];

      // 1. Statement of Comparison of Budget and Actual Amounts (SCBAA)
      if (targetStmt === 'budget_comparison') {
        const bState =
          cached && cached.targetStatement === 'budget_comparison'
            ? { year: cached.budgetYear, rows: cached.budgetRows }
            : (() => {
                const bInsp = extractBudgetComparisonFromSheet(sheet, selectedYear);
                return {
                  year: bInsp.detectedYear,
                  rows: normalizeExtractedBudgetRows(bInsp.rows),
                };
              })();

        const entryMap = new Map<string, number>();
        const budgetNotes: Record<string, string> = {};

        BUDGET_COMPARISON_ROWS.forEach((def) => {
          entryMap.set(getBudgetComparisonStorageKey(def.id, 'orig'), 0);
          entryMap.set(getBudgetComparisonStorageKey(def.id, 'final'), 0);
          entryMap.set(getBudgetComparisonStorageKey(def.id, 'actual'), 0);
        });

        let hasAnyBudgetData = false;
        bState.rows.forEach((r) => {
          if (!r.included || r.isSummaryRow || !r.selectedRowId) return;
          const addCol = (col: 'orig' | 'final' | 'actual', val: number | null) => {
            if (val === null || Math.abs(val) < 0.005) return;
            hasAnyBudgetData = true;
            const k = getBudgetComparisonStorageKey(r.selectedRowId, col);
            entryMap.set(k, Math.round(((entryMap.get(k) || 0) + val) * 100) / 100);
          };
          addCol('orig', r.original);
          addCol('final', r.final);
          addCol('actual', r.actual);
          if (r.note.trim()) {
            hasAnyBudgetData = true;
            budgetNotes[r.selectedRowId] = r.note.trim();
          }
        });

        const entries = Array.from(entryMap.entries()).map(([lineItemId, amount]) => ({
          lineItemId,
          amount,
        }));
        if (hasAnyBudgetData) {
          allSaveItems.push({
            statementType: 'budget_comparison',
            year: bState.year,
            entries,
            budgetNotes: Object.keys(budgetNotes).length > 0 ? budgetNotes : undefined,
          });
        }
        return;
      }

      // 2. Standard 4 Financial Statements (Position, Performance, Cash Flows, Net Assets)
      const stmtEncodableItems = getEncodableItemsForStatement(
        allLineItems,
        targetStmt,
        statementType,
        encodableItems
      );
      const stmtItemById = new Map<string, LineItemDefinition>();
      stmtEncodableItems.forEach((it) => stmtItemById.set(it.id, it));

      let sheetTargets: YearImportColumnTarget[];
      let sheetRows: ExtractedPositionRow[];
      let sheetAcceptedDups: Record<string, boolean>;
      let sheetVerifyOverrides: Record<string, boolean>;
      let sheetBegCash2024: number | null;
      let sheetBegNa2024: number | null;

      if (cached && cached.targetStatement === targetStmt) {
        sheetTargets = cached.yearTargets;
        sheetRows = cached.rows;
        sheetAcceptedDups = cached.acceptedDuplicateItemIds;
        sheetVerifyOverrides = cached.verifyOnlyOverrides;
        sheetBegCash2024 = cached.manualBegCash2024;
        sheetBegNa2024 = cached.manualBegNetAssets2024;
        cached.rows.forEach((r) => {
          if (r.included && r.selectedLineItemId && cached.rememberAliasMap[r.rowId]) {
            savePositionAlias(r.rawName, r.selectedLineItemId, targetStmt, r.aliasKey);
          }
        });
      } else {
        const insp = inspectPositionWorksheet(sheet, sName, selectedYear, comparativeYear);
        const init = buildInitialSheetParams(insp, selectedYear);
        const aliases = loadSavedPositionAliases(targetStmt);
        sheetTargets = init.yearTargets;
        sheetRows = extractPositionRowsFromSheet(
          sheet,
          sheetTargets,
          Math.max(0, init.startRow1Based - 1),
          'auto',
          stmtEncodableItems,
          aliases,
          targetStmt
        );
        sheetAcceptedDups = {};
        sheetVerifyOverrides = {};
        sheetBegCash2024 = null;
        sheetBegNa2024 = null;
      }

      const sheetEnabledTargets = sheetTargets.filter((t) => t.enabled);
      const newestYr = sheetEnabledTargets.reduce(
        (maxYr, t) => (Number(t.targetYear) > Number(maxYr) ? t.targetYear : maxYr),
        sheetEnabledTargets[0]?.targetYear || ''
      );

      const sheetTargetsToSave = sheetEnabledTargets.filter((target) => {
        const comp = compareTargetAgainstDatabase(
          target,
          sheetRows,
          stmtEncodableItems,
          dataStore[target.targetYear]?.[resolvedDivisionId],
          targetStmt
        );
        const isPriorComp =
          sheetEnabledTargets.length > 1 && Number(target.targetYear) < Number(newestYr);
        const defaultVerifyOnly = isPriorComp && comp.hasExistingData;
        const overrideKey = `${target.id}::${target.targetYear}`;
        if (lockedYears.has(target.targetYear)) return false;
        const isVerifyOnly = sheetVerifyOverrides[overrideKey] ?? defaultVerifyOnly;
        return !isVerifyOnly;
      });

      const savesMap = new Map<string, Map<string, number>>();
      const aggRecordsMap = new Map<string, Map<string, DivisionAggregationRecord>>();
      const unmatchedForStmt: { lineItemId: string; rawText: string; amount: string }[] = [];

      sheetTargetsToSave.forEach((target) => {
        if (!savesMap.has(target.targetYear)) {
          savesMap.set(target.targetYear, new Map<string, number>());
        }
        if (!aggRecordsMap.has(target.targetYear)) {
          aggRecordsMap.set(target.targetYear, new Map<string, DivisionAggregationRecord>());
        }
        const yearMap = savesMap.get(target.targetYear)!;
        const yearAggMap = aggRecordsMap.get(target.targetYear)!;
        const contributorsByItemId = new Map<
          string,
          {
            itemDef: LineItemDefinition;
            rows: { row: ExtractedPositionRow; amount: number; aggRec?: DivisionAggregationRecord }[];
          }
        >();

        sheetRows.forEach((r) => {
          if (!r.included) return;
          if (
            (targetStmt === 'cash_flows' &&
              r.selectedLineItemId === 'cf-sum-beg-cash' &&
              target.targetYear !== '2024') ||
            (targetStmt === 'net_assets' &&
              r.selectedLineItemId === 'na-beg-balance' &&
              target.targetYear !== '2024')
          ) {
            return;
          }
          const amt = r.amountsByTargetId[target.id];
          if (amt === null || amt === undefined || Math.abs(amt) < 0.005) return;

          if (r.selectedLineItemId) {
            const itemDef = stmtItemById.get(r.selectedLineItemId);
            const normalizedAmt = itemDef?.isContra ? Math.abs(amt) : amt;
            const nextAmt =
              Math.round(((yearMap.get(r.selectedLineItemId) || 0) + normalizedAmt) * 10000) /
              10000;
            yearMap.set(r.selectedLineItemId, nextAmt);

            if (itemDef) {
              const aggRec = r.aggregationBreakdown
                ? buildDivisionAggregationRecordForTarget(r, target.id, itemDef, fileName) ||
                  undefined
                : undefined;
              const bucket = contributorsByItemId.get(itemDef.id);
              if (bucket) {
                bucket.rows.push({ row: r, amount: normalizedAmt, aggRec });
              } else {
                contributorsByItemId.set(itemDef.id, {
                  itemDef,
                  rows: [{ row: r, amount: normalizedAmt, aggRec }],
                });
              }
            }
          } else if (target.targetYear === selectedYear) {
            unmatchedForStmt.push({
              lineItemId: '',
              rawText: r.rawName,
              amount: formatAccounting(amt),
            });
          }
        });

        contributorsByItemId.forEach(({ itemDef, rows: contributingRows }, itemId) => {
          if (contributingRows.length > 1) {
            const combinedTotal = yearMap.get(itemId) || 0;
            const components = contributingRows.flatMap(({ row, amount, aggRec }) => {
              if (aggRec && aggRec.components.length > 0) {
                return aggRec.components;
              }
              return [
                {
                  label: row.cleanedName || row.rawName,
                  amount: Math.round(amount * 10000) / 10000,
                  isParentOriginal: false,
                  excelRowNumber: row.excelRowNumber,
                },
              ];
            });
            const rowRefs = contributingRows
              .map(({ row }) =>
                row.rowId.startsWith('manual-row-')
                  ? row.cleanedName || row.rawName || 'Manual Line'
                  : `${row.cleanedName || row.rawName} (Row ${row.excelRowNumber})`
              )
              .join(' + ');
            const wasAcceptedDup = Boolean(sheetAcceptedDups[itemDef.id]);
            yearAggMap.set(itemId, {
              lineItemId: itemDef.id,
              lineItemName: itemDef.name,
              wasAggregated: true,
              aggregationReason: 'duplicate_entries',
              aggregationNote: wasAcceptedDup
                ? `Aggregated because duplicate entries were accepted (${rowRefs}).`
                : `Aggregated from ${contributingRows.length} duplicate entries mapped to ${itemDef.name} (${rowRefs}).`,
              totalAmount: Math.round(combinedTotal * 10000) / 10000,
              parentOriginalAmount: 0,
              components,
              sourceFileName: fileName,
              updatedAt: new Date().toISOString(),
            });
          } else if (contributingRows[0]?.aggRec) {
            yearAggMap.set(itemId, contributingRows[0].aggRec);
          }
        });

        if (
          targetStmt === 'cash_flows' &&
          target.targetYear === '2024' &&
          sheetBegCash2024 !== null
        ) {
          yearMap.set('cf-sum-beg-cash', sheetBegCash2024);
        }
        if (
          targetStmt === 'net_assets' &&
          target.targetYear === '2024' &&
          sheetBegNa2024 !== null
        ) {
          yearMap.set('na-beg-balance', sheetBegNa2024);
        }
      });

      savesMap.forEach((map, yr) => {
        const entries = Array.from(map.entries()).map(([lineItemId, amount]) => ({
          lineItemId,
          amount,
        }));
        if (entries.length > 0) {
          allSaveItems.push({
            statementType: targetStmt,
            year: yr,
            entries,
            aggregationRecords: Array.from(aggRecordsMap.get(yr)?.values() || []),
          });
        }
      });

      if (unmatchedForStmt.length > 0) {
        unmatchedByStatement[targetStmt] = [
          ...(unmatchedByStatement[targetStmt] || []),
          ...unmatchedForStmt,
        ];
      }
    });

    if (onSaveMultiStatementWorkbook) {
      onSaveMultiStatementWorkbook(
        allSaveItems,
        Object.keys(unmatchedByStatement).length > 0 ? unmatchedByStatement : undefined,
        resolvedDivisionId
      );
    } else {
      const fallbackSaves = allSaveItems
        .filter((item) => item.statementType === activeSheetStatement)
        .map(({ year, entries, aggregationRecords }) => ({
          year,
          entries,
          aggregationRecords,
        }));
      onSaveYearsDirectly(
        fallbackSaves,
        unmatchedByStatement[activeSheetStatement],
        activeSheetStatement,
        resolvedDivisionId
      );
    }
    onClose();
  };

  const hasClassifiedDivisionMismatch = Boolean(
    detectedWorkbookDivision?.divisionId &&
      detectedWorkbookDivision.divisionId !== divisionId
  );
  const showDivisionConfirmPrompt =
    hasClassifiedDivisionMismatch && !isDivisionConfirmed;

  const requestStageTargetWithDivisionCheck = (target: YearImportColumnTarget) => {
    if (showDivisionConfirmPrompt) {
      setPendingSaveConfirmAction({ type: 'stage_target', target });
      return;
    }
    handleStageTargetToBatch(target);
  };

  const requestSaveAllWithDivisionCheck = () => {
    if (showDivisionConfirmPrompt) {
      setPendingSaveConfirmAction({ type: 'save_all' });
      return;
    }
    handleSaveAllIncludedSheets();
  };

  if (!isOpen || !workbook) return null;

  const isMultiSheetWorkbook = workbook.SheetNames.length > 1;
  const showWorkbookPlanSection =
    isMultiSheetWorkbook ||
    sheetPlans.some(
      (p) =>
        p.classification.matchStatus === 'misspelled' ||
        p.classification.matchStatus === 'condensed' ||
        p.classification.matchStatus === 'unrecognized'
    );
  const condensedSkippedCount = sheetPlans.filter(
    (p) => p.classification.isCondensed && !p.included
  ).length;
  const hasTypoGateBlock = unconfirmedTypoPlans.length > 0;
  const isActiveSheetIncluded = Boolean(activeSheetPlan?.included && activeSheetPlan?.targetStatement);

  const singleTargetMatchesSelected =
    targetsToSave.length === 1 &&
    verifyOnlyTargets.length === 0 &&
    targetsToSave[0].targetYear === selectedYear;
  const activeYearTarget =
    targetsToSave.find((t) => t.targetYear === selectedYear) ||
    targetsToSave[0] ||
    enabledTargets.find((t) => t.targetYear === selectedYear) ||
    enabledTargets[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center gap-3 p-2 sm:p-4 bg-black/70 backdrop-blur-xs anim-overlay">
      <div
        className="anim-pop w-full min-w-0 max-w-[min(97vw,112rem)] max-h-[94vh] bg-th-surface border-2 border-th-border-strong rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="excel-import-modal-title"
      >
        {/* Pinned Header */}
        <div className="px-5 sm:px-6 py-3.5 bg-th-subtle border-b border-th-border flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-th-primary text-th-primary-fg rounded-xl border border-th-border-strong shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="excel-import-modal-title" className="text-lg sm:text-xl font-bold text-th-text leading-tight truncate">
                {isMultiSheetWorkbook ? 'Review Uploaded Excel Workbook' : 'Review Uploaded Excel File'}
              </h3>
              <p className="text-xs sm:text-sm text-th-muted mt-0.5 truncate">
                <strong className="text-th-text">{fileName}</strong>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{effectiveDivisionName}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>
                  {includedPlans.length > 1
                    ? `${includedPlans.length} Detailed Statements`
                    : STATEMENT_TITLE_MAP[activeSheetStatement]}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            <div
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 min-h-[38px] border transition-colors ${
                showDivisionConfirmPrompt
                  ? 'bg-amber-50/85 dark:bg-amber-950/35 border-amber-400 dark:border-amber-600'
                  : 'bg-th-surface border-th-border-strong'
              }`}
            >
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  showDivisionConfirmPrompt
                    ? 'text-amber-800 dark:text-amber-300 font-bold'
                    : 'text-th-muted'
                }`}
              >
                {tw('Office')}:
              </span>
              <select
                value={effectiveDivisionId}
                onChange={(e) => {
                  setTargetDivisionId(e.target.value);
                  setIsDivisionConfirmed(true);
                  setPendingSaveConfirmAction(null);
                }}
                aria-label={IS_FUNDS_APP ? 'Target fund' : 'Target Office or Division'}
                title={
                  detectedWorkbookDivision?.matchedLine
                    ? `Detected from Excel: "${detectedWorkbookDivision.matchedLine}"`
                    : IS_FUNDS_APP ? 'Choose which fund this Excel file belongs to' : 'Choose which office or division this Excel file belongs to'
                }
                className="bg-transparent text-xs sm:text-sm font-bold text-th-text focus:outline-hidden cursor-pointer pr-1"
              >
                {availableDivisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={leave.requestClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong transition-colors cursor-pointer shrink-0"
              aria-label="Close import review"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
            {leave.node}
          </div>
        </div>

        {/* Single Unified Scrollable Workspace (clean, calm, zoom-aligned) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {/* Section 0: Compact Workbook Sheets Summary + Aligned Statement Tabs */}
          {showWorkbookPlanSection && (
            <section className="bg-th-subtle border border-th-border-strong rounded-xl p-3 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                  <Layers className="w-4 h-4 text-th-accent-text shrink-0" />
                  <span className="text-sm font-bold text-th-text">Statements in this file</span>
                  <span className="text-xs sm:text-sm text-th-muted">
                    {condensedSkippedCount > 0 && `${condensedSkippedCount} condensed skipped`}
                    {unconfirmedTypoPlans.length > 0 && (
                      <span className="ml-1.5 font-bold text-amber-800 dark:text-amber-300">
                        · {unconfirmedTypoPlans.length} spelling check needed
                      </span>
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSheetPlanTableOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong transition-colors cursor-pointer shrink-0"
                >
                  <span>{isSheetPlanTableOpen ? 'Hide sheets' : 'Choose sheets'}</span>
                  {isSheetPlanTableOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Mandatory Misspelled Title Confirmation Cards (Before Proceeding) */}
              {unconfirmedTypoPlans.length > 0 && (
                <div className="space-y-2.5">
                  {unconfirmedTypoPlans.map((plan) => {
                    const cls = plan.classification;
                    const suggestedStmt = plan.targetStatement || cls.statementType || 'position';
                    return (
                      <div
                        key={`typo-${cls.sheetName}`}
                        className="rounded-xl bg-amber-50 dark:bg-amber-950/45 border border-amber-400 dark:border-amber-700 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                          <div className="min-w-0 space-y-0.5 text-sm">
                            <div className="font-bold text-amber-950 dark:text-amber-100">
                              Confirm Sheet Title for &quot;{cls.sheetName}&quot;
                            </div>
                            <p className="text-amber-900 dark:text-amber-200">
                              Found: <strong className="font-mono">&quot;{cls.detectedTitleRaw}&quot;</strong> → Did you mean{' '}
                              <span className="font-bold underline underline-offset-2">&quot;{cls.suggestedCanonicalTitle}&quot;</span> ({STATEMENT_DISPLAY_NAMES[suggestedStmt]})?
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pl-7">
                          <button
                            type="button"
                            onClick={() => handleConfirmSheetTypo(cls.sheetName)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-bold bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-xs cursor-pointer transition-colors"
                          >
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>Confirm &quot;{SHORT_STATEMENT_TAB_LABELS[suggestedStmt]}&quot;</span>
                          </button>

                          <select
                            value={suggestedStmt}
                            onChange={(e) =>
                              handleConfirmSheetTypo(cls.sheetName, e.target.value as StatementType)
                            }
                            aria-label={`Choose statement for ${cls.sheetName}`}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-th-surface border border-th-border-strong text-xs sm:text-sm font-semibold text-th-text cursor-pointer"
                          >
                            {ALL_STATEMENT_OPTIONS.map((stmtOpt) => (
                              <option key={stmtOpt} value={stmtOpt}>
                                Assign: {STATEMENT_DISPLAY_NAMES[stmtOpt]}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => handleToggleSheetPlanIncluded(cls.sheetName)}
                            className="px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-semibold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong cursor-pointer transition-colors"
                          >
                            Skip Sheet
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compressed Sheet Classification Table (Collapsed by default when all titles match cleanly) */}
              {isSheetPlanTableOpen && (
                <div className="rounded-xl border border-th-border-strong bg-th-surface overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead className="bg-th-table-head text-th-table-head-fg text-xs font-bold">
                      <tr>
                        <th className="px-3 py-2 w-24">Include</th>
                        <th className="px-3 py-2">Sheet Tab &amp; Detected Title</th>
                        <th className="px-3 py-2 whitespace-nowrap">Status</th>
                        <th className="px-3 py-2 min-w-[260px]">Target Statement</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-th-border">
                      {sheetPlans.map((plan) => {
                        const cls = plan.classification;
                        const isActiveRow = cls.sheetName === selectedSheetName;
                        const isTypoPending = cls.matchStatus === 'misspelled' && !plan.typoConfirmed;
                        return (
                          <tr
                            key={cls.sheetName}
                            title={cls.reason}
                            className={`transition-colors ${
                              isActiveRow
                                ? 'bg-th-accent/10'
                                : !plan.included
                                ? 'opacity-65 bg-th-subtle/40'
                                : 'hover:bg-th-subtle/40'
                            }`}
                          >
                            <td className="px-3 py-1.5 align-middle">
                              <label className="inline-flex items-center gap-1.5 min-h-[32px] cursor-pointer font-semibold text-th-text select-none">
                                <input
                                  type="checkbox"
                                  checked={plan.included}
                                  onChange={() => handleToggleSheetPlanIncluded(cls.sheetName)}
                                  className="w-4 h-4 accent-th-accent cursor-pointer"
                                />
                                <span>{plan.included ? 'Yes' : 'Skip'}</span>
                              </label>
                            </td>

                            <td className="px-3 py-1.5 align-middle min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-bold text-th-text truncate max-w-[260px]">
                                  {cls.sheetName}
                                </span>
                                {plan.included && plan.targetStatement && (
                                  <button
                                    type="button"
                                    onClick={() => handleSelectActiveSheet(cls.sheetName)}
                                    className={`text-xs font-bold cursor-pointer hover:underline ${
                                      isActiveRow ? 'text-th-accent-text' : 'text-th-muted hover:text-th-text'
                                    }`}
                                  >
                                    {isActiveRow ? '· Reviewing' : '· Review'}
                                  </button>
                                )}
                              </div>
                              <div className="text-[11px] text-th-muted truncate max-w-[440px]">
                                {cls.detectedDivision?.divisionName
                                  ? `${cls.detectedDivision.divisionName} · ${cls.detectedTitleRaw || 'No FS title in top rows'}`
                                  : cls.detectedTitleRaw || 'No FS title in top rows'}
                              </div>
                            </td>

                            <td className="px-3 py-1.5 align-middle whitespace-nowrap">
                              {cls.matchStatus === 'condensed' ? (
                                <span className="text-xs font-semibold text-th-muted">Condensed · Skipped</span>
                              ) : isTypoPending ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>Check Title</span>
                                </span>
                              ) : cls.isDuplicateDetailedForFs ? (
                                <span className="text-xs font-semibold text-th-muted">Duplicate · Skipped</span>
                              ) : cls.matchStatus === 'unrecognized' && !plan.included ? (
                                <span className="text-xs font-semibold text-th-muted">Unrecognized · Skipped</span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>{cls.matchStatus === 'misspelled' ? 'Confirmed' : 'Ready'}</span>
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-1.5 align-middle">
                              <select
                                value={plan.targetStatement || ''}
                                onChange={(e) =>
                                  handleChangeSheetTargetStatement(cls.sheetName, e.target.value)
                                }
                                className="w-full min-h-[34px] px-2.5 py-1 rounded-lg bg-th-input border border-th-border-strong text-xs font-semibold text-th-text cursor-pointer"
                              >
                                <option value="">Skip / Do Not Import</option>
                                {ALL_STATEMENT_OPTIONS.map((stmtOpt) => (
                                  <option key={stmtOpt} value={stmtOpt}>
                                    {STATEMENT_DISPLAY_NAMES[stmtOpt]}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tidy Aligned Included Statement Switcher Grid */}
              {includedPlans.length > 1 && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2">
                    {includedPlans.map((plan, idx) => {
                      const sName = plan.classification.sheetName;
                      const isCur = sName === selectedSheetName;
                      const needsTypo =
                        plan.classification.matchStatus === 'misspelled' && !plan.typoConfirmed;
                      const shortStmt = plan.targetStatement
                        ? SHORT_STATEMENT_TAB_LABELS[plan.targetStatement]
                        : sName;
                      return (
                        <button
                          key={`tab-${sName}`}
                          type="button"
                          onClick={() => handleSelectActiveSheet(sName)}
                          title={`${STATEMENT_DISPLAY_NAMES[plan.targetStatement!]} (${sName})`}
                          className={`w-full px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 min-w-0 ${
                            isCur
                              ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs'
                              : needsTypo
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                              : 'bg-th-surface text-th-text border-th-border-strong hover:bg-th-subtle-hover'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-bold truncate">
                              {idx + 1}. {shortStmt}
                            </div>
                            <div className="text-[11px] opacity-75 truncate font-mono">
                              {sName}
                            </div>
                          </div>
                          {needsTypo && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Active Sheet Skipped Notice */}
          {!isActiveSheetIncluded && includedPlans.length === 0 ? (
            <section className="rounded-2xl border-2 border-dashed border-th-border-strong bg-th-subtle/50 p-8 text-center space-y-2">
              <div className="text-lg font-bold text-th-text">
                No Financial Statement sheets are currently selected for import.
              </div>
              <p className="text-sm sm:text-base text-th-muted">
                Check &quot;Include?&quot; on any sheet in the list above and choose its Target Financial Statement to review and save.
              </p>
            </section>
          ) : activeSheetStatement === 'budget_comparison' ? (
            /* SCBAA (Statement of Comparison of Budget and Actual Amounts): Draft Financial Statement (Default) OR Add / Edit Line Items */
            <section className="space-y-3.5">
              <div className="bg-th-subtle border border-th-border-strong rounded-xl p-3 sm:px-4 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <div className="inline-flex items-center gap-1 p-1 bg-th-surface border border-th-border-strong rounded-xl shrink-0">
                    <button
                      type="button"
                      onClick={() => setStep3ViewMode('draft')}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        step3ViewMode === 'draft'
                          ? 'bg-th-accent text-th-accent-fg shadow-xs'
                          : 'text-th-text hover:bg-th-subtle'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span>Preview statement</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep3ViewMode('accounts')}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        step3ViewMode === 'accounts'
                          ? 'bg-th-primary text-th-primary-fg shadow-xs'
                          : 'text-th-text hover:bg-th-subtle'
                      }`}
                    >
                      <ListChecks className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit accounts &amp; amounts</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-th-muted min-w-0">
                    <span className="font-semibold text-th-text truncate max-w-[200px]" title={selectedSheetName}>
                      {selectedSheetName || 'SCBAA'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-emerald-700 dark:text-emerald-300">{budgetIncludedCount}</strong> populated
                    </span>
                    {unmatchedBudgetRows.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => setStep3ViewMode('accounts')}
                          className="font-bold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
                        >
                          {unmatchedBudgetRows.length} extra row{unmatchedBudgetRows.length === 1 ? '' : 's'} to assign
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 shrink-0">
                  <span className="text-xs sm:text-sm font-bold text-th-text whitespace-nowrap">Save to Fiscal Year:</span>
                  <select
                    value={budgetYear}
                    onChange={(e) => setBudgetYear(e.target.value)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm font-bold text-th-text cursor-pointer"
                  >
                    {!YEAR_RANGE.includes(budgetYear) && (
                      <option value={budgetYear}>FY {budgetYear}</option>
                    )}
                    {YEAR_RANGE.map((yr) => (
                      <option key={yr} value={yr}>
                        FY {yr}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {step3ViewMode === 'draft' ? (
                <div className="space-y-3">
                  {/* Compact Draft Header & Issue Notice */}
                  <div className="rounded-xl border border-th-border-strong bg-th-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-th-text">
                      <span className="text-th-muted">Draft Preview · FY {budgetYear}</span>
                      <span aria-hidden="true" className="text-th-muted">·</span>
                      <a href="#draft-scbaa-receipts" className="hover:text-th-accent-text underline">Receipts</a>
                      <span aria-hidden="true" className="text-th-muted">·</span>
                      <a href="#draft-scbaa-payments" className="hover:text-th-accent-text underline">Payments</a>
                      <span aria-hidden="true" className="text-th-muted">·</span>
                      <a href="#draft-scbaa-net" className="hover:text-th-accent-text underline">Net Receipts/Payment</a>
                    </div>

                    {unmatchedBudgetRows.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2 text-amber-900 dark:text-amber-200 font-bold">
                        <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                        <span>
                          {unmatchedBudgetRows.length} extra Excel row{unmatchedBudgetRows.length === 1 ? '' : 's'} unmatched
                        </span>
                        <button
                          type="button"
                          onClick={() => setStep3ViewMode('accounts')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-th-surface hover:bg-th-subtle-hover border border-amber-400 dark:border-amber-700 text-th-text text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          <span>Fix Line Items</span>
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>Totals auto-computed from populated categories</span>
                      </div>
                    )}
                  </div>

                  {/* Official Read-Only Draft Financial Statement Document for SCBAA */}
                  <div className="bg-white text-black p-6 sm:p-12 rounded-xl border border-th-border-strong shadow-sm font-['Times_New_Roman',Times,serif] text-[12pt] leading-snug">
                    <div className="text-center mb-8">
                      {budgetDraftHeaderLines(effectiveDivisionName, budgetYear).map((line) => (
                        <div key={line} className="text-base font-bold">
                          {line}
                        </div>
                      ))}
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11pt] border-collapse">
                        <thead>
                          <tr>
                            <th
                              rowSpan={2}
                              colSpan={2}
                              className="py-2 px-3 text-center font-bold border border-black w-[36%]"
                            >
                              Particulars
                            </th>
                            <th
                              colSpan={2}
                              className="py-1.5 px-3 text-center font-bold border-t border-r border-b border-black w-[30%]"
                            >
                              Budgeted Amount
                            </th>
                            <th
                              rowSpan={2}
                              className="py-2 px-3 text-center font-bold border-t border-r border-b border-black w-[17%]"
                            >
                              Actual Amounts on Comparable Basis
                            </th>
                            <th
                              rowSpan={2}
                              className="py-2 px-3 text-center font-bold border-t border-r border-b border-black w-[17%]"
                            >
                              Difference Final Budget and Actual
                            </th>
                          </tr>
                          <tr>
                            <th className="py-2 px-3 text-center font-bold border-b border-r border-black w-[15%]">
                              Original
                            </th>
                            <th className="py-2 px-3 text-center font-bold border-b border-r border-black w-[15%]">
                              Final
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr id="draft-scbaa-receipts">
                            <td className="pt-2 pb-0.5 pr-2 font-bold uppercase">RECEIPTS</td>
                            <td className="pt-2 pb-0.5 px-2 text-center font-bold w-14">Notes</td>
                            <td colSpan={4} />
                          </tr>
                          {budgetLiveSummary.receipts.map((row) => (
                            <tr key={`draft-rec-${row.id}`}>
                              <td className="py-0.5 pl-6 pr-2">{row.name}</td>
                              <td className="py-0.5 px-2 text-center">{row.note || ''}</td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.original)}
                              </td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.final)}
                              </td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.actual)}
                              </td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.difference)}
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td className="py-1 pl-6 pr-2 font-bold">Total Receipts</td>
                            <td className="py-1 px-2" />
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalReceipts.original)}
                            </td>
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalReceipts.final)}
                            </td>
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalReceipts.actual)}
                            </td>
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalReceipts.difference)}
                            </td>
                          </tr>

                          <tr>
                            <td colSpan={6} className="h-4" />
                          </tr>

                          <tr id="draft-scbaa-payments">
                            <td className="pt-2 pb-0.5 pr-2 font-bold uppercase">PAYMENTS</td>
                            <td colSpan={5} />
                          </tr>
                          {budgetLiveSummary.payments.map((row) => (
                            <tr key={`draft-pay-${row.id}`}>
                              <td className="py-0.5 pl-6 pr-2">{row.name}</td>
                              <td className="py-0.5 px-2 text-center">{row.note || ''}</td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.original)}
                              </td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.final)}
                              </td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.actual)}
                              </td>
                              <td className="py-0.5 px-3 text-right tabular-nums">
                                {formatBudgetComparisonNumber(row.difference)}
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td className="py-1 pl-6 pr-2 font-bold">Total Payments</td>
                            <td className="py-1 px-2" />
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalPayments.original)}
                            </td>
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalPayments.final)}
                            </td>
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalPayments.actual)}
                            </td>
                            <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                              {formatBudgetComparisonNumber(budgetLiveSummary.totalPayments.difference)}
                            </td>
                          </tr>

                          <tr>
                            <td colSpan={6} className="h-4" />
                          </tr>

                          <tr id="draft-scbaa-net">
                            <td className="py-1.5 pr-2 font-bold uppercase border-t border-black border-b-4 border-double">
                              NET RECEIPTS/PAYMENT
                            </td>
                            <td className="py-1.5 px-2 border-t border-black border-b-4 border-double" />
                            <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                              {formatBudgetComparisonNumber(budgetLiveSummary.net.original)}
                            </td>
                            <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                              {formatBudgetComparisonNumber(budgetLiveSummary.net.final)}
                            </td>
                            <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                              {formatBudgetComparisonNumber(budgetLiveSummary.net.actual)}
                            </td>
                            <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                              {formatBudgetComparisonNumber(budgetLiveSummary.net.difference)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <>

              {unmatchedBudgetRows.length > 0 && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {unmatchedBudgetRows.length} extra row{unmatchedBudgetRows.length === 1 ? '' : 's'} in Excel did not auto-match an official category — assign below to include or dismiss:
                    </span>
                  </div>
                  <div className="space-y-2">
                    {unmatchedBudgetRows.map((uRow) => (
                      <div
                        key={uRow.rowId}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-th-surface border border-th-border rounded-lg px-3 py-2 text-xs sm:text-sm"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-th-text">{uRow.rawName}</span>
                          <span className="text-th-muted ml-2 font-mono tabular-nums">
                            (Orig: {formatBudgetComparisonNumber(uRow.original || 0)}, Final: {formatBudgetComparisonNumber(uRow.final || 0)}, Actual: {formatBudgetComparisonNumber(uRow.actual || 0)})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAssignUnmatchedBudgetRow(uRow.rowId, e.target.value);
                              }
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-th-input border border-th-border-strong text-xs font-semibold text-th-text cursor-pointer"
                          >
                            <option value="">Assign to official row…</option>
                            <optgroup label="RECEIPTS">
                              {BUDGET_COMPARISON_ROWS.filter((d) => d.group === 'RECEIPTS').map((d) => (
                                <option key={d.id} value={d.id}>
                                  Receipts: {d.name}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="PAYMENTS">
                              {BUDGET_COMPARISON_ROWS.filter((d) => d.group === 'PAYMENTS').map((d) => (
                                <option key={d.id} value={d.id}>
                                  Payments: {d.name}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDismissUnmatchedBudgetRow(uRow.rowId)}
                            className="px-2.5 py-1 min-h-[34px] rounded-lg border border-th-border-strong text-xs font-semibold text-th-muted hover:text-th-text hover:bg-th-subtle cursor-pointer"
                          >
                            Ignore
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Official SCBAA Table Form (matches BudgetComparisonEntryTable) */}
              <div className="overflow-x-auto border-2 border-th-border rounded-xl bg-th-surface">
                <table className="w-full min-w-[1060px] border-collapse text-left">
                  <thead>
                    <tr className="bg-th-table-head text-th-table-head-fg text-xs sm:text-sm font-bold border-b border-th-border">
                      <th
                        rowSpan={2}
                        colSpan={2}
                        className="py-3 px-4 text-center border-r border-th-border w-[30%]"
                      >
                        Particulars
                      </th>
                      <th
                        colSpan={2}
                        className="py-2 px-4 text-center border-b border-r border-th-border w-[34%]"
                      >
                        Budgeted Amount
                      </th>
                      <th
                        rowSpan={2}
                        className="py-3 px-3 text-center border-r border-th-border w-[18%]"
                      >
                        Actual Amounts on Comparable Basis
                      </th>
                      <th
                        rowSpan={2}
                        className="py-3 px-3 text-center w-[18%]"
                      >
                        <div>Difference Final Budget and Actual</div>
                        <div className="text-[11px] font-medium opacity-80 mt-0.5">
                          Auto (Final − Actual)
                        </div>
                      </th>
                    </tr>
                    <tr className="bg-th-table-head text-th-table-head-fg text-xs sm:text-sm font-bold border-b-2 border-th-border">
                      <th className="py-2 px-3 text-center border-r border-th-border w-[17%]">
                        Original
                      </th>
                      <th className="py-2 px-3 text-center border-r border-th-border w-[17%]">
                        Final
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {(
                      [
                        {
                          label: 'RECEIPTS' as const,
                          rows: budgetLiveSummary.receipts,
                          totals: budgetLiveSummary.totalReceipts,
                          totalLabel: 'Total Receipts',
                          showNotesHeader: true,
                        },
                        {
                          label: 'PAYMENTS' as const,
                          rows: budgetLiveSummary.payments,
                          totals: budgetLiveSummary.totalPayments,
                          totalLabel: 'Total Payments',
                          showNotesHeader: false,
                        },
                      ] as const
                    ).map((sec, secIdx) => (
                      <React.Fragment key={sec.label}>
                        {secIdx > 0 && (
                          <tr>
                            <td colSpan={6} className="h-3 bg-th-surface" />
                          </tr>
                        )}
                        <tr className="bg-th-subtle/80 border-y border-th-border">
                          <td className="py-2.5 px-4 font-bold text-sm tracking-wide text-th-text uppercase">
                            {sec.label}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-xs text-th-muted uppercase">
                            {sec.showNotesHeader ? 'Notes' : ''}
                          </td>
                          <td colSpan={4} className="py-2.5 px-4 text-right text-xs text-th-muted font-medium">
                            {sec.showNotesHeader
                              ? 'Review or edit Original, Final, and Actual amounts. Difference & totals update automatically.'
                              : ''}
                          </td>
                        </tr>

                        {sec.rows.map((bRow) => {
                          const diffIsNeg = bRow.difference < -0.004;
                          return (
                            <tr
                              key={bRow.id}
                              className="border-b border-th-border/80 hover:bg-th-subtle/40 transition-colors"
                            >
                              <td className="py-2 pl-7 pr-4 text-sm font-medium text-th-text">
                                {bRow.name}
                              </td>

                              <td className="py-1.5 px-2 w-24">
                                <input
                                  type="text"
                                  value={bRow.note}
                                  onChange={(e) =>
                                    handleUpdateBudgetRowNote(bRow.id, e.target.value)
                                  }
                                  placeholder="—"
                                  aria-label={`Notes for ${bRow.name}`}
                                  className="w-full min-h-[38px] px-2 py-1.5 text-center text-sm font-mono bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:border-th-accent focus:ring-2 focus:ring-th-accent/20"
                                />
                              </td>

                              {(
                                [
                                  { col: 'original' as const, rawVal: bRow.rawOriginal, label: 'Budgeted Amount Original' },
                                  { col: 'final' as const, rawVal: bRow.rawFinal, label: 'Budgeted Amount Final' },
                                  { col: 'actual' as const, rawVal: bRow.rawActual, label: 'Actual Amounts on Comparable Basis' },
                                ] as const
                              ).map(({ col, rawVal, label }) => {
                                const cellKey = `${bRow.id}::${col}`;
                                const textVal =
                                  budgetManualTextByKey[cellKey] ??
                                  (rawVal !== null && Math.abs(rawVal) >= 0.005
                                    ? formatAccounting(rawVal)
                                    : '');
                                return (
                                  <td key={col} className="py-1.5 px-2">
                                    <input
                                      ref={(el) => {
                                        budgetInputRefs.current[cellKey] = el;
                                      }}
                                      type="text"
                                      inputMode="decimal"
                                      value={textVal}
                                      onChange={(e) =>
                                        handleUpdateBudgetRowAmount(bRow.id, col, e.target.value)
                                      }
                                      onFocus={selectOnFocus}
                                      onBlur={() => handleBlurBudgetRowAmount(bRow.id, col)}
                                      onKeyDown={(e) =>
                                        handleBudgetNumericKeyDown(e, bRow.id, col)
                                      }
                                      placeholder="0.00"
                                      aria-label={`${bRow.name} — ${label}`}
                                      className="w-full min-h-[38px] px-3 py-1.5 text-right text-sm font-mono font-semibold tabular-nums bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:border-th-accent focus:ring-2 focus:ring-th-accent/20"
                                    />
                                  </td>
                                );
                              })}

                              <td
                                className={`py-2 px-4 text-right text-sm font-mono font-semibold tabular-nums bg-th-subtle/50 select-all ${
                                  diffIsNeg ? 'text-red-700 dark:text-red-400' : 'text-th-text'
                                }`}
                                title="Auto-computed: Final Budget minus Actual Amounts on Comparable Basis"
                              >
                                {formatBudgetComparisonNumber(bRow.difference)}
                              </td>
                            </tr>
                          );
                        })}

                        <tr className="bg-th-subtle/90 border-t-2 border-b-2 border-th-border-strong font-bold text-sm text-th-text">
                          <td className="py-3 pl-7 pr-4">{sec.totalLabel}</td>
                          <td className="py-3 px-2 text-center text-xs text-th-muted">Auto</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {formatBudgetComparisonNumber(sec.totals.original)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {formatBudgetComparisonNumber(sec.totals.final)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {formatBudgetComparisonNumber(sec.totals.actual)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums ${
                              sec.totals.difference < -0.004
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-th-text'
                            }`}
                          >
                            {formatBudgetComparisonNumber(sec.totals.difference)}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}

                    <tr>
                      <td colSpan={6} className="h-3 bg-th-surface" />
                    </tr>

                    <tr className="bg-th-subtle border-t-2 border-b-4 border-double border-th-border-strong font-extrabold text-sm sm:text-base text-th-text">
                      <td className="py-3.5 px-4 uppercase tracking-wide">
                        NET RECEIPTS/PAYMENT
                      </td>
                      <td className="py-3.5 px-2 text-center text-xs font-semibold text-th-muted">
                        Auto
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums ${
                          budgetLiveSummary.net.original < -0.004
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-th-text'
                        }`}
                      >
                        {formatBudgetComparisonNumber(budgetLiveSummary.net.original)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums ${
                          budgetLiveSummary.net.final < -0.004
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-th-text'
                        }`}
                      >
                        {formatBudgetComparisonNumber(budgetLiveSummary.net.final)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums ${
                          budgetLiveSummary.net.actual < -0.004
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-th-text'
                        }`}
                      >
                        {formatBudgetComparisonNumber(budgetLiveSummary.net.actual)}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums ${
                          budgetLiveSummary.net.difference < -0.004
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-th-text'
                        }`}
                      >
                        {formatBudgetComparisonNumber(budgetLiveSummary.net.difference)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
                </>
              )}
            </section>
          ) : (
            <>
          {/* Unified Workspace Toolbar (Replaces bulky Step 1 + Step 3 headers) */}
          <section className="bg-th-subtle border border-th-border-strong rounded-xl p-3 sm:px-4 space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
              {/* Left: Primary View Switcher (Draft FS Default vs Add / Edit Line Items) */}
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <div className="inline-flex items-center gap-1 p-1 bg-th-surface border border-th-border-strong rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setStep3ViewMode('draft')}
                    className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      step3ViewMode === 'draft'
                        ? 'bg-th-accent text-th-accent-fg shadow-xs'
                        : 'text-th-text hover:bg-th-subtle'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>Preview statement</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep3ViewMode('accounts')}
                    className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      step3ViewMode === 'accounts'
                        ? 'bg-th-primary text-th-primary-fg shadow-xs'
                        : 'text-th-text hover:bg-th-subtle'
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5 shrink-0" />
                    <span>Edit accounts &amp; amounts ({stats.total})</span>
                  </button>
                </div>

                {/* Compact Match Metrics */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-th-muted min-w-0">
                  <span>
                    <strong className="text-emerald-700 dark:text-emerald-300">{stats.exactOrAlias + stats.suggested}</strong> matched
                  </span>
                </div>
              </div>

              {/* Right: Add Line + Correlated Sheet/Column Details + Change Columns */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0 min-w-0">
                {enabledTargets.length > 0 && step3ViewMode === 'accounts' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStep3ViewMode('accounts');
                      handleAddManualRow();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Add a line item manually to this upload review"
                  >
                    <Plus className="w-3.5 h-3.5 text-th-accent-text shrink-0" />
                    <span>Add Line</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsColumnSettingsOpen((prev) => !prev)}
                  title={`Reading sheet "${selectedSheetName || 'Sheet'}", ${
                    enabledTargets.length > 0
                      ? enabledTargets.map((t) => `FY ${t.targetYear} from column ${t.colLetter}`).join(', ')
                      : 'no year columns yet'
                  }. Click to change which columns or starting row are used.`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isColumnSettingsOpen
                      ? 'bg-th-accent/12 text-th-text border-th-accent'
                      : inspection && inspection.headerRowIndex < 0
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-700'
                      : 'bg-th-surface text-th-text hover:bg-th-subtle-hover border-th-border-strong'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-th-accent-text shrink-0" />
                  <span>{isColumnSettingsOpen ? 'Hide Columns' : 'Change Columns'}</span>
                  {isColumnSettingsOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0 text-th-muted" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-th-muted" />
                  )}
                </button>
              </div>
            </div>

            {isColumnSettingsOpen && (
              <div className="pt-3 border-t border-th-border space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {workbook.SheetNames.length > 1 && (
                    <label className="block space-y-1">
                      <span className="block text-xs font-bold text-th-text">Excel Sheet Tab</span>
                      <select
                        value={selectedSheetName}
                        onChange={(e) => handleSelectActiveSheet(e.target.value)}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm font-bold text-th-text cursor-pointer"
                      >
                        {workbook.SheetNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="block space-y-1">
                    <span className="block text-xs font-bold text-th-text">Account Labels Column (Excel)</span>
                    <select
                      value={lineItemColOverride === 'auto' ? 'auto' : String(lineItemColOverride)}
                      onChange={(e) =>
                        setLineItemColOverride(
                          e.target.value === 'auto' ? 'auto' : Number(e.target.value)
                        )
                      }
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm font-semibold text-th-text cursor-pointer"
                    >
                      <option value="auto">Auto-detect (before amount columns)</option>
                      {inspection?.candidateColumns.map((col) => (
                        <option key={col.colIndex} value={col.colIndex}>
                          {formatCandidateColumnLabel(col)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="block text-xs font-bold text-th-text">Starting Excel Row for Line Items (Row {startRow1Based})</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, inspection?.totalRows || 100)}
                      value={startRow1Based}
                      onChange={(e) => setStartRow1Based(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm font-mono font-bold text-th-text"
                    />
                  </label>
                </div>

                {/* Fiscal Year to Excel Column Mapping (1 card per year, 2 clear dropdowns each) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-th-muted">
                      Map Fiscal Year to Uploaded Excel Column ({inspection && inspection.headerRowIndex >= 0 ? `Headers detected on Row ${inspection.headerRowIndex + 1}` : 'Confirm columns below'})
                    </div>
                    {inspection && yearTargets.length < inspection.candidateColumns.length && (
                      <button
                        type="button"
                        onClick={handleAddExtraColumnTarget}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong text-th-text cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Year Column</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {yearTargets.map((target, idx) => (
                      <div
                        key={target.id}
                        className={`p-3 rounded-xl border transition-colors space-y-2.5 ${
                          target.enabled
                            ? 'bg-th-surface border-th-border-strong text-th-text'
                            : 'bg-th-surface/60 border-th-border text-th-muted opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={target.enabled}
                              onChange={() => handleToggleTargetEnabled(target.id)}
                              className="w-4 h-4 accent-th-accent cursor-pointer"
                              aria-label={`Include ${target.targetYear} mapping`}
                            />
                            <span>
                              {idx === 0 ? 'Current Year Column' : idx === 1 ? 'Comparative Year Column' : `Additional Year Column ${idx + 1}`}
                            </span>
                          </label>
                          {yearTargets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveColumnTarget(target.id)}
                              className="p-1 rounded text-th-muted hover:text-rose-500 hover:bg-th-subtle-hover cursor-pointer"
                              title="Remove this year column mapping"
                              aria-label={`Remove ${target.targetYear} mapping`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="block space-y-1">
                            <span className="block text-[11px] font-bold uppercase tracking-wide text-th-muted">
                              Target Fiscal Year
                            </span>
                            <select
                              value={target.targetYear}
                              onChange={(e) => handleChangeTargetYear(target.id, e.target.value)}
                              className="w-full min-h-[36px] bg-th-input border border-th-border-strong rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold text-th-text cursor-pointer"
                            >
                              {!YEAR_RANGE.includes(target.targetYear) && (
                                <option value={target.targetYear}>FY {target.targetYear}</option>
                              )}
                              {YEAR_RANGE.map((yr) => (
                                <option key={yr} value={yr}>
                                  FY {yr}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="block space-y-1">
                            <span className="block text-[11px] font-bold uppercase tracking-wide text-th-muted">
                              Excel Sheet Column
                            </span>
                            <select
                              value={target.colIndex}
                              onChange={(e) => handleChangeTargetCol(target.id, Number(e.target.value))}
                              className="w-full min-h-[36px] bg-th-input border border-th-border-strong rounded-lg px-2.5 py-1 text-xs sm:text-sm font-bold text-th-text cursor-pointer"
                              title={`Header: ${target.headerText}`}
                            >
                              {inspection?.candidateColumns.map((col) => (
                                <option key={col.colIndex} value={col.colIndex}>
                                  {formatCandidateColumnLabel(col)}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Microsoft Excel-style Preview of Uploaded Source Sheet */}
                {sheetPreviewSnapshot && sheetPreviewSnapshot.columns.length > 0 && (
                  <div className="rounded-xl border border-[#b6c2cf] bg-white text-slate-900 overflow-hidden shadow-xs">
                    <div className="px-3 py-1.5 bg-[#217346] text-white flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-bold truncate">{selectedSheetName}</span>
                        <span className="text-white/80 text-[11px]">
                          Click a row # to set Start Row (Row {startRow1Based})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {detectedLabelColIndex !== null && (
                          <span className="px-1.5 py-0.5 rounded bg-white/15 font-semibold">
                            Labels: Col {sheetPreviewSnapshot.columns.find((c) => c.colIndex === detectedLabelColIndex)?.colLetter || ''}
                          </span>
                        )}
                        {enabledTargets.map((t) => (
                          <span
                            key={`leg-${t.id}`}
                            className="px-1.5 py-0.5 rounded bg-white/20 font-bold"
                          >
                            FY {t.targetYear}: Col {t.colLetter}
                          </span>
                        ))}
                        {sheetPreviewSnapshot.totalSheetRows > sheetPreviewSnapshot.rows.length && (
                          <button
                            type="button"
                            onClick={() => setShowAllPreviewRows((prev) => !prev)}
                            className="px-2 py-0.5 rounded bg-white text-[#217346] hover:bg-emerald-50 font-bold cursor-pointer"
                          >
                            {showAllPreviewRows ? 'Show Fewer Rows' : `Show More (${sheetPreviewSnapshot.totalSheetRows} rows)`}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-[250px] overflow-auto bg-white">
                      <table className="w-full border-collapse text-[11px] sm:text-xs text-slate-900">
                        <thead className="sticky top-0 z-10 bg-[#f3f4f6] text-[#374151] border-b border-[#cbd5e1]">
                          <tr>
                            <th className="py-1 px-2 text-center font-mono font-semibold w-11 border-r border-[#cbd5e1] bg-[#e5e7eb]/70" />
                            {sheetPreviewSnapshot.columns.map((col) => {
                              const mappedTargets = enabledTargets.filter((t) => t.colIndex === col.colIndex);
                              const isLabelCol = detectedLabelColIndex === col.colIndex;
                              return (
                                <th
                                  key={`prev-col-${col.colIndex}`}
                                  className={`py-1 px-2 text-center font-semibold border-r border-[#cbd5e1] last:border-r-0 whitespace-nowrap ${
                                    mappedTargets.length > 0
                                      ? 'bg-[#dcfce7] text-[#14532d] border-b-2 border-b-[#217346]'
                                      : isLabelCol
                                      ? 'bg-[#e0f2fe] text-[#0c4a6e] border-b-2 border-b-[#0284c7]'
                                      : ''
                                  }`}
                                >
                                  <span>{col.colLetter}</span>
                                  {isLabelCol && (
                                    <span className="ml-1 text-[10px] font-medium opacity-80">(Labels)</span>
                                  )}
                                  {mappedTargets.length > 0 && (
                                    <span className="ml-1 text-[10px] font-bold">
                                      ({mappedTargets.map((t) => `FY ${t.targetYear}`).join('/')})
                                    </span>
                                  )}
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {sheetPreviewSnapshot.rows.map((pRow) => {
                            const isStartRow = pRow.rowNumber1Based === startRow1Based;
                            const isBeforeStart = pRow.rowNumber1Based < startRow1Based;
                            return (
                              <tr
                                key={`prev-r-${pRow.rowNumber1Based}`}
                                className={isBeforeStart ? 'bg-slate-50/80 text-slate-500' : 'hover:bg-slate-50'}
                              >
                                <td className="p-0 text-center border-r border-b border-[#cbd5e1] bg-[#f3f4f6] font-mono text-[11px] select-none">
                                  <button
                                    type="button"
                                    onClick={() => setStartRow1Based(pRow.rowNumber1Based)}
                                    title={`Click to set Starting Excel Row to Row ${pRow.rowNumber1Based}`}
                                    className={`w-full py-1 px-1.5 text-center cursor-pointer transition-colors ${
                                      isStartRow
                                        ? 'bg-[#217346] text-white font-bold'
                                        : 'text-[#4b5563] hover:bg-[#e5e7eb]'
                                    }`}
                                  >
                                    {pRow.rowNumber1Based}
                                  </button>
                                </td>
                                {sheetPreviewSnapshot.columns.map((col) => {
                                  const cellVal = pRow.cells[col.colIndex] || '';
                                  const isMappedAmtCol = enabledTargets.some((t) => t.colIndex === col.colIndex);
                                  const isLabelCol = detectedLabelColIndex === col.colIndex;
                                  const looksNumeric = /^[-₱(]?\d/.test(cellVal.trim());
                                  return (
                                    <td
                                      key={`prev-c-${pRow.rowNumber1Based}-${col.colIndex}`}
                                      className={`py-1 px-2 border-r border-b border-[#e2e8f0] last:border-r-0 max-w-[260px] truncate ${
                                        isStartRow
                                          ? 'bg-[#dcfce7]/55 font-semibold'
                                          : isMappedAmtCol
                                          ? 'bg-[#f0fdf4]/70'
                                          : isLabelCol
                                          ? 'bg-[#f0f9ff]/60'
                                          : ''
                                      } ${looksNumeric || isMappedAmtCol ? 'font-mono tabular-nums text-right' : 'text-left'}`}
                                      title={cellVal || undefined}
                                    >
                                      {cellVal}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="px-3 py-1 bg-[#f1f5f9] border-t border-[#cbd5e1] flex items-center justify-between text-[11px] text-slate-600">
                      <span className="px-2 py-0.5 bg-white border border-t-0 border-[#cbd5e1] font-semibold text-[#217346] rounded-b">
                        {selectedSheetName}
                      </span>
                      <span>Row {startRow1Based} selected as line-item start</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Line Items Search & Filter Controls (only when Add / Edit Line Items mode is active) */}
            {step3ViewMode === 'accounts' && !['duplicates', 'attention'].includes(filterMode) && (
              <div className="pt-2.5 border-t border-th-border flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="relative flex-1 min-w-[200px] max-w-md">
                  <Search className="w-4 h-4 text-th-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={rowSearchQuery}
                    onChange={(e) => setRowSearchQuery(e.target.value)}
                    placeholder="Find an account in this file..."
                    className="w-full min-h-[36px] pl-9 pr-8 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-xs sm:text-sm font-medium text-th-text placeholder:text-th-muted"
                  />
                  {rowSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setRowSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-th-muted hover:text-th-text cursor-pointer"
                      aria-label="Clear row search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-th-surface border border-th-border-strong rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFilterMode('all')}
                    className={`px-2.5 py-1 min-h-[30px] rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      filterMode === 'all'
                        ? 'bg-th-primary text-th-primary-fg shadow-xs'
                        : 'text-th-text hover:bg-th-subtle'
                    }`}
                  >
                    All ({stats.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('attention')}
                    className={`px-2.5 py-1 min-h-[30px] rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      filterMode === 'attention'
                        ? 'bg-th-primary text-th-primary-fg shadow-xs'
                        : 'text-th-text hover:bg-th-subtle'
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>Needs Review ({stats.attentionCount})</span>
                  </button>
                  {(duplicateRowCount > 0 || acceptedDuplicateRowCount > 0 || filterMode === 'duplicates') && (
                    <button
                      type="button"
                      onClick={() => setFilterMode('duplicates')}
                      className={`px-2.5 py-1 min-h-[30px] rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                        filterMode === 'duplicates'
                          ? duplicateRowCount > 0
                            ? 'bg-amber-500 text-slate-950 shadow-xs'
                            : 'bg-emerald-600 text-white shadow-xs'
                          : duplicateRowCount > 0
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/40 hover:bg-amber-500/25'
                          : 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35 hover:bg-emerald-500/20'
                      }`}
                    >
                      {duplicateRowCount > 0 ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {duplicateRowCount > 0
                          ? `Duplicates (${duplicateRowCount})`
                          : `Aggregated (${acceptedDuplicateRowCount})`}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFilterMode('matched')}
                    className={`px-2.5 py-1 min-h-[30px] rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      filterMode === 'matched'
                        ? 'bg-th-primary text-th-primary-fg shadow-xs'
                        : 'text-th-text hover:bg-th-subtle'
                    }`}
                  >
                    Matched ({stats.exactOrAlias + stats.suggested})
                  </button>
                  {stats.skippedSummaryCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilterMode('skipped')}
                      className={`px-2.5 py-1 min-h-[30px] rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        filterMode === 'skipped'
                          ? 'bg-th-primary text-th-primary-fg shadow-xs'
                          : 'text-th-text hover:bg-th-subtle'
                      }`}
                    >
                      Skipped Totals ({stats.skippedSummaryCount})
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Things to check: every problem in one tidy box, one line and one button each */}
          {(() => {
            // While fixing one kind of problem (after Review / Choose accounts), a single header takes its place
            if (step3ViewMode === 'accounts' && (filterMode === 'duplicates' || filterMode === 'attention')) return null;
            type Check = { key: string; tone: 'warn' | 'info'; title: React.ReactNode; detail?: React.ReactNode; actions: React.ReactNode };
            const btn =
              'inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] max-w-full rounded-lg text-sm font-bold text-left cursor-pointer transition-colors sm:whitespace-nowrap';
            const primaryBtn = `${btn} bg-th-accent text-th-accent-fg hover:bg-th-accent-hover`;
            const plainBtn = `${btn} bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle-hover`;
            const checks: Check[] = [];

            if (showDivisionConfirmPrompt && detectedWorkbookDivision) {
              checks.push({
                key: 'office',
                tone: 'warn',
                title: (
                  <>
                    This file looks like it is for <strong>{detectedWorkbookDivision.divisionName}</strong>.
                  </>
                ),
                detail: <>You are on {divisionName}. {tw('Which office should it be saved to?')}</>,
                actions: (
                  <>
                    <button
                      type="button"
                      className={primaryBtn}
                      onClick={() => {
                        if (detectedWorkbookDivision.divisionId) setTargetDivisionId(detectedWorkbookDivision.divisionId);
                        setIsDivisionConfirmed(true);
                        setPendingSaveConfirmAction(null);
                      }}
                    >
                      {detectedWorkbookDivision.divisionName}
                    </button>
                    <button
                      type="button"
                      className={plainBtn}
                      onClick={() => {
                        setTargetDivisionId(divisionId);
                        setIsDivisionConfirmed(true);
                        setPendingSaveConfirmAction(null);
                      }}
                    >
                      {divisionName}
                    </button>
                  </>
                ),
              });
            }

            if (auditDiscrepancies.length > 0) {
              const years = Array.from(new Set(auditDiscrepancies.map((d) => d.yearLabel)));
              const isActive = auditDiscrepancies.some((d) => d.id === activeDiscrepancy?.id);
              checks.push({
                key: 'totals',
                tone: 'warn',
                title: <>Some totals don&apos;t match your Excel file ({years.join(', ')}).</>,
                detail: (
                  <>
                    {years
                      .map((y) => {
                        const first = auditDiscrepancies.find((d) => d.yearLabel === y)!;
                        return `${y}: ${first.sectionLabel} is off by ₱${formatAccounting(Math.abs(first.diffAmount))}`;
                      })
                      .join(' · ')}
                    . Usually an account is missing, repeated or has a wrong amount.
                  </>
                ),
                actions: (
                  <button
                    type="button"
                    className={isActive ? plainBtn : primaryBtn}
                    onClick={() => handleReviewDiscrepancy(auditDiscrepancies[0])}
                  >
                    <FileSpreadsheet className="w-4 h-4 shrink-0" />
                    {isActive ? 'Shown in Excel' : 'Show in Excel'}
                  </button>
                ),
              });
            }

            if (stats.unmatched > 0) {
              checks.push({
                key: 'unmatched',
                tone: 'warn',
                title: (
                  <>
                    {stats.unmatched} row{stats.unmatched === 1 ? ' has' : 's have'} no account yet.
                  </>
                ),
                detail: <>Pick the right account, or it will not be saved.</>,
                actions: (
                  <button
                    type="button"
                    className={primaryBtn}
                    onClick={() => {
                      setStep3ViewMode('accounts');
                      setFilterMode('attention');
                    }}
                  >
                    Choose account{stats.unmatched === 1 ? '' : 's'}
                  </button>
                ),
              });
            }

            if (duplicateLineItemIds.size > 0) {
              checks.push({
                key: 'repeated',
                tone: 'warn',
                title: (
                  <>
                    {duplicateLineItemIds.size} account{duplicateLineItemIds.size === 1 ? ' appears' : 's appear'} more
                    than once.
                  </>
                ),
                detail: <>Combine the rows, or change one of them to a different account.</>,
                actions: (
                  <button
                    type="button"
                    className={primaryBtn}
                    onClick={() => {
                      // On the statement, open the first repeated account right there
                      const flag = document.querySelector<HTMLElement>('[data-repeated-account]:not([data-combined])');
                      if (flag) {
                        if (flag.getAttribute('aria-expanded') !== 'true') flag.click();
                        flag.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        return;
                      }
                      setStep3ViewMode('accounts');
                      setFilterMode('duplicates');
                    }}
                  >
                    Review
                  </button>
                ),
              });
            }

            // Once the combined amount is broken down (Region VI app), this check goes away
            if (lumpedDepRows.length > 0 && (IS_FUNDS_APP || breakDownYears.length > 0)) {
              checks.push({
                key: 'lumped',
                tone: 'warn',
                title: <>Depreciation is one total in this file.</>,
                detail: <>{tw('This office is left out of Region VI Consolidated until it is listed per PPE account.')}</>,
                actions: (
                  <>
                    {breakDownYears.map(({ targetId, year }) => (
                      <button
                        key={targetId}
                        type="button"
                        className="px-3 py-1.5 text-sm font-bold rounded-lg bg-red-700 hover:bg-red-800 text-white cursor-pointer"
                        onClick={() => setBreakDownTargetId(targetId)}
                      >
                        Break down FY {year}
                      </button>
                    ))}
                    <button type="button" className={plainBtn} onClick={() => setIsLumpedDepPromptOpen(true)}>
                      Read more
                    </button>
                  </>
                ),
              });
            }

            const lockedInFile = Array.from(new Set(enabledTargets.map((t) => t.targetYear))).filter((y) =>
              lockedYears.has(y)
            );
            if (lockedInFile.length > 0) {
              checks.push({
                key: 'locked',
                tone: 'info',
                title: (
                  <>
                    FY {lockedInFile.join(' and FY ')} {lockedInFile.length === 1 ? 'is' : 'are'} locked (finished).
                  </>
                ),
                detail: <>It is only compared with this file and stays as saved. Unlock it in Settings → Finished years.</>,
                actions: <></>,
              });
            }
            const savedDiffering = existingDbComparisons.filter(
              ({ comparison, target }) => !comparison.isFullMatch && !lockedYears.has(target.targetYear)
            );
            if (savedDiffering.length > 0) {
              const yrs = savedDiffering.map(({ target }) => `FY ${target.targetYear}`).join(' and ');
              const replacing = savedDiffering.filter((c) => !c.isVerifyOnly).map(({ target }) => `FY ${target.targetYear}`);
              const keeping = savedDiffering.filter((c) => c.isVerifyOnly).map(({ target }) => `FY ${target.targetYear}`);
              checks.push({
                key: 'saved',
                tone: 'info',
                title: (
                  <>
                    {yrs} {savedDiffering.length === 1 ? 'is' : 'are'} already saved, with different amounts.
                  </>
                ),
                detail: (
                  <>
                    {replacing.length > 0 && <>Saving replaces {replacing.join(' and ')}. </>}
                    {keeping.length > 0 && <>{keeping.join(' and ')} is only compared and stays as saved.</>}
                    {' '}Tick a year to save it.
                  </>
                ),
                actions: (
                  <>
                    {savedDiffering.map(({ target, isVerifyOnly, overrideKey }) => (
                      <label key={overrideKey} className={`${plainBtn} select-none`}>
                        <input
                          type="checkbox"
                          checked={!isVerifyOnly}
                          onChange={(e) =>
                            setVerifyOnlyOverrides((prev) => ({ ...prev, [overrideKey]: !e.target.checked }))
                          }
                          className="w-4 h-4 cursor-pointer"
                        />
                        Save FY {target.targetYear}
                      </label>
                    ))}
                    <button type="button" className={plainBtn} onClick={() => setIsDbCheckOpen((v) => !v)}>
                      {isDbCheckOpen ? 'Hide changes' : 'See changes'}
                    </button>
                  </>
                ),
              });
            }

            const problems = checks.filter((c) => c.tone === 'warn').length;
            const hasTotals =
              (activeSheetStatement === 'position' && accountingVerificationByTarget.length > 0) ||
              (activeSheetStatement !== 'position' && otherStatementVerificationByTarget.length > 0);

            if (checks.length === 0) {
              return (
                <section className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    Everything checks out. You can save.
                  </div>
                  {hasTotals && (
                    <button type="button" className={plainBtn} onClick={() => setIsSummaryTotalsOpen((v) => !v)}>
                      {isSummaryTotalsOpen ? 'Hide totals' : 'See totals'}
                    </button>
                  )}
                </section>
              );
            }

            return (
              <section
                className={`rounded-2xl border shadow-sm ${
                  problems > 0
                    ? 'border-amber-400/80 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/25'
                    : 'border-th-border-strong bg-th-subtle'
                }`}
                aria-label="Things to check"
              >
                <button
                  type="button"
                  onClick={() => setIsChecksCollapsed((v) => !v)}
                  aria-expanded={!isChecksCollapsed}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {problems > 0 ? (
                      <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <Info className="w-5 h-5 shrink-0 text-th-accent-text" />
                    )}
                    <span className="text-base font-bold text-th-text">
                      {problems > 0
                        ? `${problems} thing${problems === 1 ? '' : 's'} to check before saving`
                        : 'Good to know before saving'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-th-muted shrink-0">
                    {isChecksCollapsed ? 'Show' : 'Hide'}
                    {isChecksCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  </span>
                </button>
                {!isChecksCollapsed && (
                  <>
                    <ol className="px-3 pb-2 space-y-1.5 anim-fade">
                      {checks.map((c, i) => (
                        <li
                          key={c.key}
                          className="rounded-xl bg-th-surface border border-th-border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-[1_1_22rem]">
                            <span
                              className={`mt-0.5 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                                c.tone === 'warn'
                                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                                  : 'bg-th-accent/15 text-th-accent-text'
                              }`}
                              aria-hidden="true"
                            >
                              {c.tone === 'warn' ? i + 1 : 'i'}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm sm:text-base font-semibold text-th-text leading-snug">{c.title}</div>
                              {c.detail && <div className="text-sm text-th-muted leading-snug mt-0.5">{c.detail}</div>}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full max-sm:w-full max-sm:pl-9">{c.actions}</div>
                        </li>
                      ))}
                    </ol>
                    {hasTotals && (
                      <div className="px-4 pb-3">
                        <button
                          type="button"
                          onClick={() => setIsSummaryTotalsOpen((v) => !v)}
                          className="text-sm font-bold text-th-accent-text hover:underline cursor-pointer"
                        >
                          {isSummaryTotalsOpen ? 'Hide totals' : 'See totals from your file'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            );
          })()}
          {/* Compact Audit & Tally Verification Strip (Collapsed when healthy; calm actionable list when flagged) */}
          {activeSheetStatement === 'position' &&
            accountingVerificationByTarget.length > 0 &&
            (() => {

              if (!isSummaryTotalsOpen) return null;

              return (
                <section
                  className={`space-y-2.5 ${
                    step3ViewMode === 'accounts'
                      ? 'sticky -top-5 z-20 bg-th-surface rounded-xl shadow-md'
                      : ''
                  }`}
                >
                  {(                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-th-text">
                        <Scale className="w-4 h-4 text-th-accent-text shrink-0" />
                        <span>Totals from your file</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsSummaryTotalsOpen(false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-th-surface hover:bg-th-subtle border border-th-border-strong text-xs font-bold text-th-text cursor-pointer"
                      >
                        <span>Hide totals</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {isSummaryTotalsOpen && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                      {accountingVerificationByTarget.map(
                        ({
                          target,
                          computedAssetsSum,
                          computedLiabilitiesSum,
                          computedEquitySum,
                          computedLiabEquitySum,
                          absEquationDiff,
                          isExactBalanced,
                          isLooseBalanced,
                          excelAssetsVal,
                          assetsDiff,
                          culprits,
                          unmatchedCount,
                        }) => {
                          const cardIssues = [...culprits];
                          if (
                            isLooseBalanced &&
                            excelAssetsVal !== null &&
                            assetsDiff !== null &&
                            assetsDiff > 1.0
                          ) {
                            cardIssues.push(
                              `Computed Assets (₱${formatAccounting(computedAssetsSum)}) differs from sheet Total Assets (₱${formatAccounting(excelAssetsVal)}) by ₱${formatAccounting(assetsDiff)}.`
                            );
                          }
                          if (isLooseBalanced && unmatchedCount > 0 && cardIssues.length === 0) {
                            cardIssues.push(`${unmatchedCount} included row(s) still need an official account match.`);
                          }
                          const cardHealthy = isLooseBalanced && cardIssues.length === 0;

                          return (
                            <div
                              key={target.id}
                              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                                cardHealthy
                                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                                  : 'bg-amber-50/85 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700'
                              }`}
                            >
                              <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-black/10 dark:border-white/10">
                                  <div className="text-sm sm:text-base font-bold text-th-text">
                                    FY {target.targetYear}{' '}
                                    <span className="text-xs font-semibold text-th-muted">
                                      (Column {target.colLetter})
                                    </span>
                                  </div>
                                  <div
                                    className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold shrink-0 ${
                                      cardHealthy
                                        ? 'text-emerald-800 dark:text-emerald-200'
                                        : 'text-amber-950 dark:text-amber-100'
                                    }`}
                                  >
                                    {cardHealthy ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                                    ) : (
                                      <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                                    )}
                                    <span>
                                      {!isLooseBalanced
                                        ? `Off by ₱${formatAccounting(absEquationDiff)}`
                                        : cardIssues.length > 0
                                        ? `${cardIssues.length} Item(s) to Check`
                                        : isExactBalanced
                                        ? 'Balanced'
                                        : `Balanced (₱${formatAccounting(absEquationDiff)} rounding)`}
                                    </span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:text-sm">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Total Assets:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(computedAssetsSum)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Liabilities + Equity:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(computedLiabEquitySum)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Total Liabilities:</span>
                                    <span className="font-mono font-semibold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(computedLiabilitiesSum)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Total Equity:</span>
                                    <span className="font-mono font-semibold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(computedEquitySum)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  )}
                </section>
              );
            })()}

          {activeSheetStatement !== 'position' &&
            otherStatementVerificationByTarget.length > 0 &&
            (() => {
              const auditHeading =
                activeSheetStatement === 'performance'
                  ? 'Performance Audit Check'
                  : activeSheetStatement === 'cash_flows'
                  ? 'Cash Flow Audit Check'
                  : 'Net Assets / Equity Audit Check';

              if (!isSummaryTotalsOpen) return null;

              return (
                <section className="space-y-2.5">
                  {(                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-th-text">
                        <Scale className="w-4 h-4 text-th-accent-text shrink-0" />
                        <span>{auditHeading}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsSummaryTotalsOpen(false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-th-surface hover:bg-th-subtle border border-th-border-strong text-xs font-bold text-th-text cursor-pointer"
                      >
                        <span>Hide totals</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {isSummaryTotalsOpen && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                      {otherStatementVerificationByTarget.map((summary) => (
                        <div
                          key={summary.target.id}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                            summary.isHealthy
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                              : 'bg-amber-50/85 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700'
                          }`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-black/10 dark:border-white/10">
                              <div className="text-sm sm:text-base font-bold text-th-text">
                                FY {summary.target.targetYear}{' '}
                                <span className="text-xs font-semibold text-th-muted">
                                  (Column {summary.target.colLetter})
                                </span>
                              </div>
                              <div
                                className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold shrink-0 ${
                                  summary.isHealthy
                                    ? 'text-emerald-800 dark:text-emerald-200'
                                    : 'text-amber-950 dark:text-amber-100'
                                }`}
                              >
                                {summary.isHealthy ? (
                                  <>
                                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                                    <span>Totals Verified</span>
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                                    <span>{summary.warnings.length} Item(s) to Check</span>
                                  </>
                                )}
                              </div>
                            </div>

                            {activeSheetStatement === 'performance' && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:text-sm">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-th-muted font-medium">Total Revenue:</span>
                                  <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                    ₱{formatAccounting(summary.revenueSum)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-th-muted font-medium">Operating Expenses:</span>
                                  <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                    ₱{formatAccounting(summary.expensesSum)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-th-muted font-medium">Net Subsidy &amp; Transfers:</span>
                                  <span className="font-mono font-semibold text-th-text tabular-nums shrink-0">
                                    ₱{formatAccounting(summary.transfersSum)}
                                  </span>
                                </div>
                                {(Math.abs(summary.nonOpSum) > 0.005 || Math.abs(summary.lossesSum) > 0.005) && (
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Non-Op Income/(Losses):</span>
                                    <span className="font-mono font-semibold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.nonOpNetSum)}
                                    </span>
                                  </div>
                                )}
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-th-text">Surplus/(Deficit):</span>
                                  <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                    ₱{formatAccounting(summary.periodSurplus)}
                                  </span>
                                </div>
                              </div>
                            )}

                            {activeSheetStatement === 'cash_flows' && (
                              <div className="space-y-2 text-xs sm:text-sm">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Net Operating:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.netOp)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Net Investing:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.netInv)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Net Financing:</span>
                                    <span className="font-mono font-semibold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.netFin)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-th-text">Net Change in Cash:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.netCashChange)}
                                    </span>
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-black/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-th-muted font-medium">
                                      Cash, Jan 1{summary.target.targetYear === '2024' ? ' (Beg.)' : ''}:
                                    </span>
                                    {summary.target.targetYear === '2024' && isEditingModalBegCash2024 ? (
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="text"
                                          value={modalBegCash2024Input}
                                          onChange={(e) => setModalBegCash2024Input(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleUpdateModalBegCash2024(parseNumberInput(modalBegCash2024Input));
                                            } else if (e.key === 'Escape') {
                                              setIsEditingModalBegCash2024(false);
                                            }
                                          }}
                                          placeholder="0.00"
                                          autoFocus
                                          className="w-28 px-2 py-0.5 text-right font-mono text-xs font-bold bg-th-surface text-th-text border border-th-accent rounded-md focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateModalBegCash2024(parseNumberInput(modalBegCash2024Input))
                                          }
                                          className="px-2 py-0.5 text-xs font-bold bg-th-accent text-th-accent-fg rounded-md cursor-pointer"
                                        >
                                          Apply
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setIsEditingModalBegCash2024(false)}
                                          className="px-2 py-0.5 text-xs font-bold bg-th-surface text-th-text border border-th-border-strong rounded-md cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="font-mono font-bold text-th-text tabular-nums">
                                          ₱{formatAccounting(summary.jan1Cash)}
                                        </span>
                                        {summary.target.targetYear === '2024' && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setModalBegCash2024Input(
                                                summary.jan1Cash !== 0 ? String(summary.jan1Cash) : ''
                                              );
                                              setIsEditingModalBegCash2024(true);
                                            }}
                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-bold rounded-md bg-sky-500/15 hover:bg-sky-500/25 text-sky-900 dark:text-sky-200 border border-sky-500/40 cursor-pointer"
                                          >
                                            <Pencil className="w-2.5 h-2.5" />
                                            <span>{summary.jan1Cash === 0 ? 'Encode' : 'Edit'}</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-th-text">Cash, Dec 31:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.dec31Cash)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {activeSheetStatement === 'net_assets' && (
                              <div className="space-y-2 text-xs sm:text-sm">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-th-muted font-medium">
                                      Jan 1 Balance{summary.target.targetYear === '2024' ? ' (Beg.)' : ''}:
                                    </span>
                                    {summary.target.targetYear === '2024' && isEditingModalBegNa2024 ? (
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="text"
                                          value={modalBegNa2024Input}
                                          onChange={(e) => setModalBegNa2024Input(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleUpdateModalBegNa2024(parseNumberInput(modalBegNa2024Input));
                                            } else if (e.key === 'Escape') {
                                              setIsEditingModalBegNa2024(false);
                                            }
                                          }}
                                          placeholder="0.00"
                                          autoFocus
                                          className="w-28 px-2 py-0.5 text-right font-mono text-xs font-bold bg-th-surface text-th-text border border-th-accent rounded-md focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateModalBegNa2024(parseNumberInput(modalBegNa2024Input))
                                          }
                                          className="px-2 py-0.5 text-xs font-bold bg-th-accent text-th-accent-fg rounded-md cursor-pointer"
                                        >
                                          Apply
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setIsEditingModalBegNa2024(false)}
                                          className="px-2 py-0.5 text-xs font-bold bg-th-surface text-th-text border border-th-border-strong rounded-md cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="font-mono font-bold text-th-text tabular-nums">
                                          ₱{formatAccounting(summary.jan1NetAssets)}
                                        </span>
                                        {summary.target.targetYear === '2024' && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setModalBegNa2024Input(
                                                summary.jan1NetAssets !== 0 ? String(summary.jan1NetAssets) : ''
                                              );
                                              setIsEditingModalBegNa2024(true);
                                            }}
                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-bold rounded-md bg-sky-500/15 hover:bg-sky-500/25 text-sky-900 dark:text-sky-200 border border-sky-500/40 cursor-pointer"
                                          >
                                            <Pencil className="w-2.5 h-2.5" />
                                            <span>{summary.jan1NetAssets === 0 ? 'Encode' : 'Edit'}</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Beg. Adjustments:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.begAdjSum)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">Restated Balance:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.restatedNetAssets)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-th-muted font-medium">CY Changes:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                      ₱{formatAccounting(summary.cyChangesSum)}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                                  <span className="font-bold text-th-text">Balance at Dec 31:</span>
                                  <span className="font-mono font-bold text-th-text tabular-nums shrink-0">
                                    ₱{formatAccounting(summary.dec31NetAssets)}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })()}

          {/* Compact Database Match Strip (Expandable on demand) */}
          {existingDbComparisons.length > 0 && isDbCheckOpen && (
            <section className="rounded-xl border border-th-border-strong bg-th-subtle p-3 sm:px-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-th-text shrink-0">
                    <Database className="w-4 h-4 text-th-accent-text shrink-0" />
                    <span>Already saved:</span>
                  </div>

                  {existingDbComparisons.map(({ target, comparison, isVerifyOnly, overrideKey }) => {
                    const hasDiffs = comparison.differences.length > 0;
                    return (
                      <div
                        key={`db-chip-${target.id}`}
                        className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
                      >
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            comparison.isFullMatch
                              ? 'text-emerald-800 dark:text-emerald-200'
                              : 'text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {comparison.isFullMatch ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            FY {target.targetYear}:{' '}
                            {comparison.isFullMatch
                              ? `Matches DB (${comparison.exactMatchCount}/${comparison.databaseItemCount})`
                              : !hasDiffs && comparison.unmatchedNonZeroCount > 0
                              ? `${comparison.exactMatchCount} match · ${comparison.unmatchedNonZeroCount} unmatched`
                              : `${comparison.differences.length} diff${comparison.differences.length > 1 ? 's' : ''} vs DB`}
                          </span>
                        </span>

                        <label
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-th-surface border border-th-border text-xs font-semibold text-th-text cursor-pointer select-none"
                          title={
                            isVerifyOnly
                              ? `FY ${target.targetYear} is protected and will not be overwritten.`
                              : `Saving will update FY ${target.targetYear} in the database.`
                          }
                        >
                          <input
                            type="checkbox"
                            checked={isVerifyOnly}
                            onChange={(e) =>
                              setVerifyOnlyOverrides((prev) => ({
                                ...prev,
                                [overrideKey]: e.target.checked,
                              }))
                            }
                            className="w-3.5 h-3.5 accent-th-accent cursor-pointer"
                          />
                          <span>Verify only</span>
                        </label>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setIsDbCheckOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong text-xs font-bold text-th-text cursor-pointer shrink-0"
                >
                  <span>{isDbCheckOpen ? 'Hide' : 'Details'}</span>
                  {isDbCheckOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {isDbCheckOpen && (
                <div className="pt-2.5 border-t border-th-border space-y-3">
                  {existingDbComparisons.map(
                    ({ target, comparison, isPriorComparativeYear, isVerifyOnly, overrideKey }) => {
                      const isDiffsCollapsed = Boolean(collapsedDiffTargets[target.id]);
                      const hasDiffs = comparison.differences.length > 0;

                      return (
                        <div
                          key={target.id}
                          className={`rounded-xl border p-3.5 space-y-3 ${
                            comparison.isFullMatch
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                              : 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-400 dark:border-amber-800'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                            <div>
                              <strong className="text-th-text">FY {target.targetYear}</strong>{' '}
                              <span className="text-th-muted">
                                (Col {target.colLetter} · {isPriorComparativeYear ? 'Comparative Year' : 'Saved in DB'})
                              </span>
                            </div>
                            <span className="text-xs font-medium text-th-muted">
                              {isVerifyOnly
                                ? `Protected (Verify Only)`
                                : `Will update FY ${target.targetYear} on save`}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs sm:text-sm">
                            {comparison.sectionSummaries.map((sec) => {
                              const secMatch = Math.abs(sec.variance) < 0.01;
                              return (
                                <div
                                  key={sec.key}
                                  className="p-2.5 rounded-lg bg-th-surface/90 border border-th-border space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-th-text">{sec.label}</span>
                                    <span
                                      className={`text-xs font-bold ${
                                        secMatch
                                          ? 'text-emerald-700 dark:text-emerald-300'
                                          : 'text-amber-800 dark:text-amber-300'
                                      }`}
                                    >
                                      {secMatch
                                        ? 'Matches DB'
                                        : `Diff ${sec.variance >= 0 ? '+' : '-'}₱${formatAccounting(Math.abs(sec.variance))}`}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-xs text-th-muted">
                                    <span>Uploaded:</span>
                                    <span className="font-mono font-bold text-th-text tabular-nums">
                                      ₱{formatAccounting(sec.uploaded)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-xs text-th-muted">
                                    <span>Saved in DB:</span>
                                    <span className="font-mono font-semibold text-th-text tabular-nums">
                                      ₱{formatAccounting(sec.db)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {hasDiffs && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100">
                                  Differing Accounts ({comparison.differences.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCollapsedDiffTargets((prev) => ({
                                      ...prev,
                                      [target.id]: !prev[target.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong text-xs font-bold text-th-text cursor-pointer"
                                >
                                  <span>{isDiffsCollapsed ? 'Show Rows' : 'Hide Rows'}</span>
                                  {isDiffsCollapsed ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>

                              {!isDiffsCollapsed && (
                                <div className="rounded-lg border border-th-border-strong bg-th-surface overflow-x-auto max-h-[240px] overflow-y-auto">
                                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                                    <thead className="sticky top-0 bg-th-table-head text-th-table-head-fg text-xs font-bold">
                                      <tr>
                                        <th className="px-3 py-2">Official Account</th>
                                        <th className="px-3 py-2 text-right whitespace-nowrap">Uploaded</th>
                                        <th className="px-3 py-2 text-right whitespace-nowrap">Saved DB</th>
                                        <th className="px-3 py-2 text-right whitespace-nowrap">Diff</th>
                                        <th className="px-3 py-2 whitespace-nowrap">Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-th-border">
                                      {comparison.differences.map((d) => (
                                        <tr key={d.lineItemId} className="hover:bg-th-subtle/60">
                                          <td className="px-3 py-2">
                                            <div className="font-bold text-th-text">{d.itemName}</div>
                                            <div className="text-[11px] text-th-muted">
                                              {d.subsection} › {d.group}
                                            </div>
                                          </td>
                                          <td className="px-3 py-2 text-right font-mono font-bold text-th-text tabular-nums whitespace-nowrap">
                                            {Math.abs(d.uploadedAmount) >= 0.005
                                              ? `₱${formatAccounting(d.uploadedAmount)}`
                                              : '—'}
                                          </td>
                                          <td className="px-3 py-2 text-right font-mono font-semibold text-th-text tabular-nums whitespace-nowrap">
                                            {Math.abs(d.databaseAmount) >= 0.005
                                              ? `₱${formatAccounting(d.databaseAmount)}`
                                              : '—'}
                                          </td>
                                          <td className="px-3 py-2 text-right font-mono font-bold text-amber-800 dark:text-amber-300 tabular-nums whitespace-nowrap">
                                            {d.difference >= 0 ? '+' : '-'}₱{formatAccounting(Math.abs(d.difference))}
                                          </td>
                                          <td className="px-3 py-2 font-semibold text-xs whitespace-nowrap">
                                            {d.status === 'missing_in_upload' ? (
                                              <span className="text-rose-700 dark:text-rose-300">Missing in Upload</span>
                                            ) : d.status === 'new_in_upload' ? (
                                              <span className="text-amber-800 dark:text-amber-300">Not in Saved DB</span>
                                            ) : (
                                              <span className="text-amber-800 dark:text-amber-300">Amount Differs</span>
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}

                          <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-th-text cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isVerifyOnly}
                              onChange={(e) =>
                                setVerifyOnlyOverrides((prev) => ({
                                  ...prev,
                                  [overrideKey]: e.target.checked,
                                }))
                              }
                              className="w-4 h-4 accent-th-accent cursor-pointer shrink-0"
                            />
                            <span>
                              Verify only — keep existing saved FY {target.targetYear} database unchanged
                            </span>
                          </label>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </section>
          )}

          {/* Sub-accounts found in the file: keep separate or combine into the parent */}
          {(() => {
            const groups = new Map<string, { label: string; rows: ExtractedPositionRow[] }>();
            rows.forEach((r) => {
              if (!r.subAccountOf || !r.included) return;
              const g = groups.get(r.subAccountOf.parentItemId) || { label: r.subAccountOf.parentLabel, rows: [] };
              g.rows.push(r);
              groups.set(r.subAccountOf.parentItemId, g);
            });
            if (groups.size === 0) return null;
            return (
              <section className="rounded-xl border border-th-border-strong bg-th-subtle px-4 py-3 space-y-2">
                <div className="text-sm font-bold text-th-text">Sub-accounts in this file</div>
                <ul className="space-y-2">
                  {Array.from(groups.entries()).map(([parentId, g]) => {
                    const combined = g.rows.every((r) => r.selectedLineItemId === parentId);
                    return (
                      <li key={parentId} className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 text-sm text-th-text">
                          <span className="font-bold">{g.label}</span>
                          <span className="text-th-muted">
                            {' '}— {g.rows.length} sub-account{g.rows.length === 1 ? '' : 's'}:{' '}
                            {g.rows.map((r) => r.cleanedName || r.rawName).join(', ')}
                          </span>
                        </div>
                        <div className="inline-flex p-1 rounded-lg bg-th-surface border border-th-border-strong shrink-0" role="group" aria-label={`How to save ${g.label}`}>
                          <button
                            type="button"
                            onClick={() => handleSetSubAccountsCombined(parentId, false)}
                            aria-pressed={!combined}
                            className={`px-3 py-1.5 rounded-md text-sm font-bold cursor-pointer transition-colors ${
                              !combined ? 'bg-th-accent text-th-accent-fg' : 'text-th-text hover:bg-th-subtle'
                            }`}
                          >
                            Keep separate
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetSubAccountsCombined(parentId, true)}
                            aria-pressed={combined}
                            className={`px-3 py-1.5 rounded-md text-sm font-bold cursor-pointer transition-colors ${
                              combined ? 'bg-th-accent text-th-accent-fg' : 'text-th-text hover:bg-th-subtle'
                            }`}
                          >
                            Combine into parent
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })()}

          {/* Main Workspace: Draft Financial Statement (Default) OR Add / Edit Line Items */}
          <section key={`${step3ViewMode}-${filterMode}`} className="space-y-3.5 anim-fade">

            {step3ViewMode === 'accounts' && (filterMode === 'duplicates' || filterMode === 'attention') && (
              <div
                id="focused-review"
                className="scroll-mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-th-subtle border border-th-border-strong px-4 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('all');
                    setStep3ViewMode('draft');
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-th-surface border border-th-border-strong text-sm font-bold text-th-text hover:bg-th-subtle-hover cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back to the statement
                </button>
                <span className="text-base font-bold text-th-text">
                  {filterMode === 'duplicates' ? 'Fixing: repeated accounts' : 'Fixing: rows without an account'}
                </span>
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className="text-sm font-bold text-th-accent-text hover:underline cursor-pointer"
                >
                  Show all {stats.total} rows
                </button>
              </div>
            )}

            {step3ViewMode === 'accounts' &&
              (duplicateGroups.length > 0 ||
                (filterMode === 'duplicates' && activePendingDupRowIds.size > 0)) && (
              <div className="rounded-xl bg-th-surface border border-amber-500/50 px-4 py-3 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  {duplicateGroups.length > 0 ? (
                    <div className="min-w-0">
                      <div className="text-base font-bold text-th-text">
                        {duplicateGroups.length === 1
                          ? 'This account appears twice in your file'
                          : `${duplicateGroups.length} accounts appear more than once in your file`}
                      </div>
                      <div className="text-sm text-th-muted">
                        <strong className="text-th-text">Combine them</strong>, or give one row a different account below.
                      </div>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <div className="text-base font-bold text-th-text">Choose a different account for this row</div>
                      <div className="text-sm text-th-muted">
                        Pick the right account below, or untick Include. It leaves this list once it no longer repeats
                        another row.
                      </div>
                    </div>
                  )}
                </div>

                {duplicateGroups.length > 0 && (
                  <ul className="divide-y divide-amber-500/25 rounded-lg bg-th-surface/70 border border-amber-500/30">
                    {duplicateGroups.map((grp) => (
                      <li key={grp.lineItemId} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="font-bold text-th-text min-w-0">{grp.officialName}</span>
                        <span className="flex flex-wrap items-center gap-1.5 text-sm text-th-muted">
                          {grp.rows.map((r) => (
                            <button
                              key={r.rowId}
                              type="button"
                              onClick={() => jumpToAccountRow(r.rowId)}
                              title="Go to this row"
                              className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-amber-900 dark:text-amber-200 font-bold text-xs cursor-pointer transition-colors"
                            >
                              {r.rowId.startsWith('manual-row-') ? 'Added line' : `Row ${r.excelRowNumber}`}
                            </button>
                          ))}
                        </span>
                        <span className="text-xs text-th-muted font-mono tabular-nums">
                          {enabledTargets
                            .map((t) => {
                              const sum = grp.rows.reduce((acc, r) => acc + (r.amountsByTargetId[t.id] ?? 0), 0);
                              return `FY ${t.targetYear} ₱${formatAccounting(sum)}`;
                            })
                            .join(' · ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAcceptDuplicateGroup(grp.lineItemId)}
                          className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer transition-colors"
                        >
                          <Check className="w-4 h-4 shrink-0" />
                          <span>Combine them</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {duplicateGroups.length > 1 && (
                    <button
                      type="button"
                      onClick={handleAcceptAllDuplicateGroups}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Combine all ({duplicateGroups.length})</span>
                    </button>
                  )}
                  {filterMode !== 'duplicates' && (
                    <button
                      type="button"
                      onClick={() => setFilterMode('duplicates')}
                      className="px-3.5 py-2 min-h-[40px] rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap bg-th-surface hover:bg-th-subtle border border-th-border-strong text-th-text"
                    >
                      Show only these {duplicateRowCount} rows
                    </button>
                  )}
                </div>
              </div>
            )}

            {step3ViewMode === 'accounts' && acceptedDuplicateGroups.length > 0 && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-4 py-3 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      Accepted &amp; Aggregated Duplicates ({acceptedDuplicateGroups.length}) — a note will be saved explaining these accounts were aggregated from duplicate entries:
                    </span>
                  </div>
                  {duplicateGroups.length === 0 && filterMode === 'duplicates' && (
                    <button
                      type="button"
                      onClick={() => setFilterMode('all')}
                      className="px-3 py-1.5 rounded-lg bg-th-surface hover:bg-th-subtle border border-th-border-strong text-xs font-bold text-th-text cursor-pointer"
                    >
                      Show All {stats.total} Rows
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  {acceptedDuplicateGroups.map((grp) => {
                    const combinedSummary = enabledTargets
                      .map((t) => {
                        const sum = grp.rows.reduce(
                          (acc, r) => acc + (r.amountsByTargetId[t.id] ?? 0),
                          0
                        );
                        return `FY ${t.targetYear}: ₱${formatAccounting(sum)}`;
                      })
                      .join(' · ');
                    return (
                      <div
                        key={`accepted-${grp.lineItemId}`}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-th-text"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-bold">{grp.officialName}:</span>
                          <span className="text-th-muted">
                            {grp.rows
                              .map((r) =>
                                r.rowId.startsWith('manual-row-')
                                  ? r.cleanedName || r.rawName || 'Manual Line'
                                  : `Row ${r.excelRowNumber} (${r.cleanedName || r.rawName})`
                              )
                              .join(' + ')}
                          </span>
                          {combinedSummary && (
                            <span className="font-mono tabular-nums font-bold text-emerald-800 dark:text-emerald-300">
                              → {combinedSummary}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleUnacceptDuplicateGroup(grp.lineItemId)}
                          className="px-2.5 py-1 rounded-lg bg-th-surface hover:bg-th-subtle border border-emerald-500/40 text-xs font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer transition-colors shrink-0"
                        >
                          Undo
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {step3ViewMode === 'accounts' &&
              activeSheetStatement === 'cash_flows' &&
              hasEnabled2024Target && (
                <div className="rounded-xl bg-sky-500/10 border-2 border-sky-500/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-bold text-th-text">
                      FY 2024 Beginning Cash &amp; Cash Equivalents (January 1)
                    </div>
                    <div className="text-xs sm:text-sm text-th-muted font-medium">
                      No 2023 prior data exists, so 2024 January 1 Cash can be encoded directly here (2025+ auto-computes from 2024 Dec 31).
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    {isEditingModalBegCash2024 ? (
                      <>
                        <input
                          type="text"
                          value={modalBegCash2024Input}
                          onChange={(e) => setModalBegCash2024Input(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleUpdateModalBegCash2024(parseNumberInput(modalBegCash2024Input));
                            } else if (e.key === 'Escape') {
                              setIsEditingModalBegCash2024(false);
                            }
                          }}
                          placeholder="0.00"
                          autoFocus
                          className="w-36 px-2.5 py-1.5 text-right font-mono text-sm font-bold bg-th-surface text-th-text border-2 border-th-accent rounded-xl focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateModalBegCash2024(parseNumberInput(modalBegCash2024Input))
                          }
                          className="px-3 py-1.5 text-sm font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-xl cursor-pointer"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingModalBegCash2024(false)}
                          className="px-3 py-1.5 text-sm font-bold bg-th-surface text-th-text border border-th-border-strong rounded-xl cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="font-mono text-base font-bold text-th-text tabular-nums">
                          ₱{formatAccounting(resolvedBegCash2024)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setModalBegCash2024Input(
                              resolvedBegCash2024 !== 0 ? String(resolvedBegCash2024) : ''
                            );
                            setIsEditingModalBegCash2024(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-bold rounded-xl bg-th-surface hover:bg-th-subtle-hover text-th-text border-2 border-th-border-strong cursor-pointer transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{resolvedBegCash2024 === 0 ? 'Encode Jan 1 (2024)' : 'Edit Jan 1 (2024)'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

            {step3ViewMode === 'draft' ? (
              <div>
                <div className="min-w-0">
                  <DraftStatementPreview
                    statementType={activeSheetStatement}
                    divisionId={effectiveDivisionId}
                    dataStore={dataStore}
                    divisionName={effectiveDivisionName}
                    selectedYear={selectedYear}
                    encodableItems={encodableItemsForActiveSheet}
                    rows={rows}
                    enabledTargets={enabledTargets}
                    unmatchedCount={stats.unmatched}
                    duplicateCount={duplicateLineItemIds.size}
                    repeatedItemIds={duplicateLineItemIds}
                    getAmountSource={getStatementAmountSource}
                    onEditAmount={handleEditStatementAmount}
                    onChangeAccount={handleSelectRowLineItem}
                    onRemoveRow={
                      IS_FUNDS_APP
                        ? undefined
                        : (rowId) => {
                            if (rows.find((r) => r.rowId === rowId)?.included) handleToggleRowInclude(rowId);
                          }
                    }
                    breakDownYears={breakDownYears}
                    onBreakDown={setBreakDownTargetId}
                    rememberByRowId={rememberAliasMap}
                    onRememberChange={handleToggleRememberAlias}
                    combinedItemIds={acceptedDuplicateLineItemIds}
                    onCombineRepeated={handleAcceptDuplicateGroup}
                    onUncombineRepeated={handleUnacceptDuplicateGroup}
                    auditMarkersByColKey={draftAuditMarkersByColKey}
                    activeAuditScrollTarget={activeAuditScrollTarget}
                    onInspectDiscrepancy={handleInspectAuditFlag}
                    manualBegCash2024={manualBegCash2024}
                    onUpdateBegCash2024={handleUpdateModalBegCash2024}
                    manualBegNetAssets2024={manualBegNetAssets2024}
                    onUpdateBegNetAssets2024={handleUpdateModalBegNa2024}
                    onTransferMiscIncome={
                      activeSheetStatement === 'performance'
                        ? handleTransferMiscIncome
                        : undefined
                    }
                    onBackToAccounts={(filterNeedsReview) => {
                      setStep3ViewMode('accounts');
                      if (filterNeedsReview) {
                        setFilterMode('attention');
                      }
                    }}
                  />
                </div>


              </div>
            ) : enabledTargets.length === 0 ? (
              <div className="py-12 px-6 text-center text-base sm:text-lg text-th-muted font-medium border-2 border-dashed border-th-border-strong rounded-2xl">
                Please open &quot;Change Columns&quot; above and select at least one year column to import.
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="py-12 px-6 text-center text-base sm:text-lg text-th-muted font-medium border-2 border-th-border rounded-2xl space-y-3">
                <div>
                  {stats.total === 0
                    ? 'No account rows with balances were found under the selected year columns. Try opening "Change Columns" above to check the Starting Excel Row or mapped Excel columns.'
                    : filterMode === 'duplicates' && duplicateRowCount === 0
                    ? 'All duplicate account conflicts are now resolved!'
                    : 'No rows match your current filter or search.'}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {(filterMode !== 'all' || rowSearchQuery) && stats.total > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterMode('all');
                        setRowSearchQuery('');
                      }}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-th-subtle hover:bg-th-subtle-hover border-2 border-th-border-strong text-base font-bold text-th-text cursor-pointer"
                    >
                      Show All {stats.total} Rows
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddManualRow}
                    className="px-4 py-2.5 min-h-[44px] rounded-xl bg-th-subtle hover:bg-th-subtle-hover border-2 border-th-border-strong text-base font-bold text-th-text cursor-pointer inline-flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4 text-th-accent-text" />
                    <span>Add Another Line</span>
                  </button>
                </div>
              </div>
            ) : (
              (() => {
                const gridCols = `96px minmax(180px, 1fr) minmax(300px, 1.75fr) ${enabledTargets
                  .map(() => 'minmax(150px, 0.7fr)')
                  .join(' ')}`;
                const minTableWidthPx = 640 + enabledTargets.length * 158;

                return (
                  <div className="space-y-2">
                  <p className="flex items-center gap-2 text-sm text-th-muted">
                    <Pencil className="w-4 h-4 shrink-0 text-th-accent-text" />
                    <span>
                      Click an <strong className="text-th-text">account</strong> or{' '}
                      <strong className="text-th-text">amount</strong> to change it. <strong className="text-th-text">Undo</strong> brings back the Excel value.
                    </span>
                  </p>
                  <div className="border-2 border-th-border-strong rounded-2xl overflow-hidden bg-th-surface shadow-xs">
                    <div className="overflow-x-auto">
                      <div className="w-full" style={{ minWidth: `${minTableWidthPx}px` }}>
                        <div
                          className="bg-th-table-head text-th-table-head-fg px-4 py-3.5 grid gap-4 text-sm font-bold items-center border-b border-th-border"
                          style={{ gridTemplateColumns: gridCols }}
                        >
                          <div className="text-center">Include?</div>
                          <div className="min-w-0">Name in Your File</div>
                          <div className="min-w-0">Official Account Match</div>
                          {enabledTargets.map((target) => {
                            const entry = dbComparisonByTargetId[target.id];
                            return (
                              <div key={target.id} className="text-right min-w-0">
                                <div className="whitespace-nowrap">
                                  FY {target.targetYear} (Col {target.colLetter})
                                </div>
                                {entry?.isVerifyOnly && (
                                  <div className="text-xs font-semibold opacity-80 whitespace-nowrap">
                                    Verify vs DB
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className="divide-y divide-th-border">
                          {visibleRows.map((row) => {
                            const isManualRow = row.rowId.startsWith('manual-row-');
                            const isDup = Boolean(
                              row.included && row.selectedLineItemId && duplicateLineItemIds.has(row.selectedLineItemId)
                            );
                            const dupInfo = isDup ? duplicateInfoByRowId[row.rowId] : undefined;
                            const isAcceptedDup = Boolean(
                              row.included &&
                                row.selectedLineItemId &&
                                acceptedDuplicateLineItemIds.has(row.selectedLineItemId)
                            );
                            const acceptedDupInfo = isAcceptedDup
                              ? acceptedDuplicateInfoByRowId[row.rowId]
                              : undefined;
                            const selectedDef = row.selectedLineItemId
                              ? itemById.get(row.selectedLineItemId)
                              : undefined;
                            const variantLookupKey = normalizeAliasKey(
                              selectedDef?.name || row.recommendation.bestItem?.name || row.rawName
                            );
                            const sameNameVariants =
                              sameNameVariantsByNormName.get(variantLookupKey) || EMPTY_LINE_ITEMS;

                            return (
                              <ImportReviewRow
                                key={row.rowId}
                                row={row}
                                gridCols={gridCols}
                                statementType={activeSheetStatement}
                                encodableItems={encodableItemsForActiveSheet}
                                enabledTargets={enabledTargets}
                                selectedDef={selectedDef}
                                isDup={isDup}
                                dupInfo={dupInfo}
                                isAcceptedDup={isAcceptedDup}
                                acceptedDupInfo={acceptedDupInfo}
                                hasMultipleDupGroups={duplicateGroups.length > 1}
                                isPulsed={highlightedRowId === row.rowId}
                                isDropdownOpen={activeDropdownRowId === row.rowId}
                                rememberAlias={Boolean(rememberAliasMap[row.rowId])}
                                isExpandedAgg={Boolean(expandedAggRowIds[row.rowId])}
                                showCompareDupButton={filterMode !== 'duplicates'}
                                sameNameVariants={sameNameVariants}
                                dbComparisonByTargetId={
                                  existingDbComparisons.length > 0
                                    ? dbComparisonByTargetId
                                    : EMPTY_DB_COMPARISON_MAP
                                }
                                manualAmountTextByKey={
                                  typedTextByRowId.get(row.rowId) || EMPTY_MANUAL_TEXT_MAP
                                }
                                onToggleInclude={handleToggleRowInclude}
                                onRemoveManualRow={handleRemoveManualRow}
                                onUpdateManualRowName={handleUpdateManualRowName}
                                onUpdateManualRowAmount={handleUpdateManualRowAmount}
                                onBlurManualRowAmount={handleBlurManualRowAmount}
                                onResetRowAmount={handleResetRowAmount}
                                onSelectLineItem={handleSelectRowLineItem}
                                onDropdownOpenChange={handleRowDropdownOpenChange}
                                onToggleRememberAlias={handleToggleRememberAlias}
                                onToggleExpandAgg={handleToggleExpandAgg}
                                onJumpToRow={jumpToAccountRow}
                                onShowDuplicatesFilter={handleShowDuplicatesFilter}
                                onAcceptDuplicateGroup={handleAcceptDuplicateGroup}
                                onUnacceptDuplicateGroup={handleUnacceptDuplicateGroup}
                              />
                            );
                          })}
                        </div>
                        <div className="px-4 py-3 bg-th-subtle/60 border-t border-th-border flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={handleAddManualRow}
                            className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border-2 border-th-border-strong transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4 text-th-accent-text shrink-0" />
                            <span>Add Another Line</span>
                          </button>
                          <span className="text-xs sm:text-sm text-th-muted font-medium">
                            Account missing from the file? Add it here.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  </div>
                );
              })()
            )}
          </section>
            </>
          )}
        </div>

        {/* Pinned Footer Actions */}
        <div
          className={`px-6 py-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 transition-colors ${
            pendingSaveConfirmAction && showDivisionConfirmPrompt
              ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700'
              : 'bg-th-subtle border-th-border'
          }`}
        >
          {pendingSaveConfirmAction && showDivisionConfirmPrompt && detectedWorkbookDivision ? (
            <>
              <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-amber-950 dark:text-amber-100">
                <Building2 className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                <span>
                  {tw('Confirm office before saving:')}{' '}
                  <strong>{effectiveDivisionName}</strong>{' '}
                  <span className="text-xs sm:text-sm font-normal text-amber-900 dark:text-amber-200">
                    (current page is {divisionName})
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingSaveConfirmAction(null)}
                  className="px-3.5 py-2 min-h-[40px] text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingSaveConfirmAction;
                    setTargetDivisionId(divisionId);
                    setIsDivisionConfirmed(true);
                    setPendingSaveConfirmAction(null);
                    if (action.type === 'stage_target') {
                      handleStageTargetToBatch(action.target, divisionId);
                    } else {
                      handleSaveAllIncludedSheets(divisionId);
                    }
                  }}
                  className="px-4 py-2 min-h-[40px] text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong rounded-xl cursor-pointer transition-colors"
                >
                  Use {divisionName}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingSaveConfirmAction;
                    const chosenId = effectiveDivisionId;
                    setIsDivisionConfirmed(true);
                    setPendingSaveConfirmAction(null);
                    if (action.type === 'stage_target') {
                      handleStageTargetToBatch(action.target, chosenId);
                    } else {
                      handleSaveAllIncludedSheets(chosenId);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2 min-h-[40px] text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs cursor-pointer transition-colors"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>
                    Confirm &amp;{' '}
                    {pendingSaveConfirmAction.type === 'stage_target' ? 'Load' : 'Save'} to{' '}
                    {effectiveDivisionName}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="min-w-0 text-sm text-th-text font-semibold">
                {hasTypoGateBlock ? (
                  <span className="text-amber-800 dark:text-amber-300 font-bold">
                    Confirm or skip {unconfirmedTypoPlans.length} misspelled sheet title
                    {unconfirmedTypoPlans.length === 1 ? '' : 's'} above before saving or loading.
                  </span>
                ) : includedPlans.length === 0 ? (
                  'Select at least one detailed sheet above to continue.'
                ) : includedPlans.length > 1 ? (
                  `Ready to save ${includedPlans.length} statements.`
                ) : activeSheetStatement === 'budget_comparison' ? (
                  `Target: FY ${budgetYear} · Budget Comparison (${budgetIncludedCount} populated rows).`
                ) : enabledTargets.length === 0 ? (
                  'Select at least one year column above to continue.'
                ) : targetsToSave.length === 0 ? (
                  `All selected columns (${verifyOnlyTargets.map((t) => `FY ${t.targetYear}`).join(' & ')}) are set to Verify Only — uncheck "Verify only" above if you want to save updates.`
                ) : verifyOnlyTargets.length > 0 ? (
                  `Ready to save ${stats.exactOrAlias + stats.suggested} matched accounts for ${targetsToSave
                    .map((t) => `FY ${t.targetYear}`)
                    .join(' & ')} (${verifyOnlyTargets.map((t) => `FY ${t.targetYear}`).join(' & ')} only compared).`
                ) : targetsToSave.length > 1 ? (
                  `Ready to save ${stats.exactOrAlias + stats.suggested} matched accounts for ${targetsToSave
                    .map((t) => `FY ${t.targetYear}`)
                    .join(' & ')}.`
                ) : (
                  `Target: FY ${targetsToSave[0].targetYear} (${stats.includedCount} included rows).`
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={leave.requestClose}
                  className="px-4 py-2.5 min-h-[42px] text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>

                {includedPlans.length > 1 ? (
                  <>
                    <button
                      type="button"
                      disabled={hasTypoGateBlock || includedPlans.length === 0}
                      onClick={requestSaveAllWithDivisionCheck}
                      className="px-5 py-2.5 min-h-[42px] text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 rounded-xl shadow-xs cursor-pointer transition-colors"
                    >
                      Save All {includedPlans.length} Statements
                    </button>
                  </>
                ) : activeSheetStatement === 'budget_comparison' ? (
                  <button
                    type="button"
                    disabled={
                      hasTypoGateBlock ||
                      includedPlans.length === 0 ||
                      budgetRows.filter(
                        (r) =>
                          r.included &&
                          !r.isSummaryRow &&
                          r.selectedRowId &&
                          (r.original !== null || r.final !== null || r.actual !== null)
                      ).length === 0
                    }
                    onClick={requestSaveAllWithDivisionCheck}
                    className="px-5 py-2.5 min-h-[42px] text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 rounded-xl shadow-xs cursor-pointer transition-colors"
                  >
                    Save Budget Comparison (FY {budgetYear})
                  </button>
                ) : singleTargetMatchesSelected && activeYearTarget ? (
                  <>
                    <button
                      type="button"
                      disabled={
                        hasTypoGateBlock ||
                        includedPlans.length === 0 ||
                        (stats.exactOrAlias + stats.suggested === 0 &&
                          !(activeSheetStatement === 'cash_flows' && hasEnabled2024Target && manualBegCash2024 !== null) &&
                          !(activeSheetStatement === 'net_assets' && hasEnabled2024Target && manualBegNetAssets2024 !== null))
                      }
                      onClick={requestSaveAllWithDivisionCheck}
                      className="px-4 py-2.5 min-h-[42px] text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover disabled:opacity-50 border border-th-border-strong rounded-xl cursor-pointer transition-colors"
                    >
                      Save Directly (FY {selectedYear})
                    </button>
                    <button
                      type="button"
                      disabled={
                        hasTypoGateBlock ||
                        includedPlans.length === 0 ||
                        (stats.includedCount === 0 &&
                          !(activeSheetStatement === 'cash_flows' && hasEnabled2024Target && manualBegCash2024 !== null) &&
                          !(activeSheetStatement === 'net_assets' && hasEnabled2024Target && manualBegNetAssets2024 !== null))
                      }
                      onClick={() => requestStageTargetWithDivisionCheck(activeYearTarget)}
                      className="px-5 py-2.5 min-h-[42px] text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 rounded-xl shadow-xs cursor-pointer transition-colors"
                    >
                      Load {stats.includedCount} Rows to Form
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={
                        hasTypoGateBlock ||
                        includedPlans.length === 0 ||
                        targetsToSave.length === 0 ||
                        (stats.exactOrAlias + stats.suggested === 0 &&
                          !(activeSheetStatement === 'cash_flows' && hasEnabled2024Target && manualBegCash2024 !== null) &&
                          !(activeSheetStatement === 'net_assets' && hasEnabled2024Target && manualBegNetAssets2024 !== null))
                      }
                      onClick={requestSaveAllWithDivisionCheck}
                      className="px-5 py-2.5 min-h-[42px] text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 rounded-xl shadow-xs cursor-pointer transition-colors"
                    >
                      {targetsToSave.length > 0
                        ? `Save ${targetsToSave.map((t) => `FY ${t.targetYear}`).join(' & ')}`
                        : 'Verify Only Mode'}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Your Excel sheet, beside the review window (slides over it on smaller screens) */}
                {activeDiscrepancy && sheetPreviewSnapshot && !isSheetPanelCollapsed && (() => {
        const targetObj = yearTargets.find((t) => t.id === activeDiscrepancy.targetId);
        const targetColIndex = targetObj?.colIndex ?? -1;
        const excelTotalRowNum = activeDiscrepancy.excelRowNumber;
        const cellRef =
          excelTotalRowNum !== null
            ? `${activeDiscrepancy.colLetter}${excelTotalRowNum}`
            : activeDiscrepancy.colLetter;

        return (
          <aside
            aria-label="Your Excel sheet"
            className="anim-panel-right max-xl:fixed max-xl:bottom-2 max-xl:right-2 max-xl:z-[56] max-xl:w-[min(94vw,520px)] max-xl:h-[min(60vh,520px)] xl:relative xl:w-[min(36vw,600px)] xl:h-[min(60vh,580px)] shrink-0 rounded-2xl border-2 border-[#217346] bg-white text-slate-900 shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Microsoft Excel-style Window Header */}
            <div className="px-3 py-2 bg-[#217346] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span className="text-xs sm:text-sm font-bold truncate">
                  {selectedSheetName || 'Uploaded Excel'}
                </span>
                <span className="text-[11px] text-white/85 whitespace-nowrap">
                  · {activeDiscrepancy.yearLabel} (Col {activeDiscrepancy.colLetter})
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsSheetPanelCollapsed(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  title="Fold the Excel sheet to the side"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                  Hide
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDiscrepancyId(null)}
                  className="p-1 rounded text-white/90 hover:bg-white/20 cursor-pointer"
                  title="Close the Excel sheet"
                  aria-label="Close the Excel sheet"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Optional multi-discrepancy selector strip */}
            {auditDiscrepancies.length > 1 && (
              <div className="px-2.5 py-1.5 bg-[#f1f5f9] border-b border-[#cbd5e1] flex flex-wrap gap-1.5">
                {auditDiscrepancies.map((d) => {
                  const selected = d.id === activeDiscrepancy.id;
                  return (
                    <button
                      key={`comp-tab-${d.id}`}
                      type="button"
                      onClick={() => handleReviewDiscrepancy(d)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#217346] text-white border-[#217346]'
                          : 'bg-white text-slate-700 border-[#cbd5e1] hover:bg-slate-50'
                      }`}
                    >
                      {d.yearLabel} · {d.sectionLabel}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Excel Name Box + Formula Bar */}
            <div className="px-2.5 py-1.5 bg-[#f8fafc] border-b border-[#cbd5e1] flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-xs bg-white border border-[#cbd5e1] font-mono font-bold text-slate-800 shrink-0">
                {cellRef}
              </span>
              <span className="text-slate-400 font-serif italic shrink-0">fx</span>
              <div className="flex-1 min-w-0 px-2 py-0.5 rounded-xs bg-white border border-[#e2e8f0] text-[11px] text-slate-700 truncate">
                <span className="font-semibold">{activeDiscrepancy.sectionLabel}:</span>{' '}
                <span className="font-mono font-bold text-slate-900">
                  {activeDiscrepancy.excelAmount !== null
                    ? formatAccounting(activeDiscrepancy.excelAmount)
                    : '—'}
                </span>
                <span className="text-slate-500 ml-2">
                  (Draft FS: {formatAccounting(activeDiscrepancy.computedAmount)} · Diff:{' '}
                  {formatAccounting(activeDiscrepancy.diffAmount)})
                </span>
              </div>
            </div>

            {/* Authentic Microsoft Excel Spreadsheet Grid */}
            <div id="excel-sheet-scroll" className="flex-1 min-h-0 overflow-auto bg-white">
              <table className="w-full border-collapse text-[11px] sm:text-xs text-slate-900">
                <thead className="sticky top-0 z-10 bg-[#f3f4f6] text-[#374151] border-b border-[#cbd5e1]">
                  <tr>
                    <th className="py-1 px-2 text-center font-mono font-semibold w-10 border-r border-[#cbd5e1] bg-[#e5e7eb]/70" />
                    {sheetPreviewSnapshot.columns.map((col) => {
                      const isFocusCol = col.colIndex === targetColIndex;
                      const isLabelCol = col.colIndex === detectedLabelColIndex;
                      return (
                        <th
                          key={`cmp-sheet-h-${col.colIndex}`}
                          className={`py-1 px-2 text-center font-semibold border-r border-[#cbd5e1] last:border-r-0 whitespace-nowrap ${
                            isFocusCol
                              ? 'bg-[#dcfce7] text-[#14532d] border-b-2 border-b-[#217346]'
                              : isLabelCol
                              ? 'bg-[#e0f2fe] text-[#0c4a6e]'
                              : ''
                          }`}
                        >
                          {col.colLetter}
                          {isFocusCol ? ` · ${activeDiscrepancy.yearLabel}` : ''}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {sheetPreviewSnapshot.rows.map((pRow) => {
                    const isFlaggedRow =
                      excelTotalRowNum !== null && pRow.rowNumber1Based === excelTotalRowNum;
                    return (
                      <tr
                        key={`cmp-sheet-r-${pRow.rowNumber1Based}`}
                        id={`excel-sheet-row-${pRow.rowNumber1Based}`}
                        className={isFlaggedRow ? 'bg-[#fef9c3]/75 font-bold' : 'hover:bg-slate-50'}
                      >
                        <td
                          className={`py-1 px-1.5 text-center font-mono text-[11px] border-r border-b border-[#cbd5e1] select-none ${
                            isFlaggedRow
                              ? 'bg-[#217346] text-white font-bold'
                              : 'bg-[#f3f4f6] text-[#4b5563]'
                          }`}
                        >
                          {pRow.rowNumber1Based}
                        </td>
                        {sheetPreviewSnapshot.columns.map((col) => {
                          const cellVal = pRow.cells[col.colIndex] || '';
                          const isFocusCol = col.colIndex === targetColIndex;
                          const isActiveCell = isFlaggedRow && isFocusCol;
                          const looksNumeric = /^[-₱(]?\d/.test(cellVal.trim());
                          return (
                            <td
                              key={`cmp-sheet-c-${pRow.rowNumber1Based}-${col.colIndex}`}
                              className={`py-1 px-2 border-r border-b border-[#e2e8f0] last:border-r-0 max-w-[240px] truncate ${
                                isActiveCell
                                  ? 'bg-[#fef08a] ring-2 ring-inset ring-[#217346] text-slate-950 font-bold'
                                  : isFocusCol
                                  ? 'bg-[#f0fdf4]/70 text-slate-900'
                                  : 'text-slate-900'
                              } ${looksNumeric || isFocusCol ? 'font-mono tabular-nums text-right' : 'text-left'}`}
                              title={cellVal || undefined}
                            >
                              {cellVal}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Excel Bottom Sheet Tab Strip */}
            <div className="px-3 py-1 bg-[#f1f5f9] border-t border-[#cbd5e1] flex items-center justify-between text-[11px] text-slate-600">
              <span className="px-2.5 py-0.5 bg-white border border-t-0 border-[#cbd5e1] font-bold text-[#217346] rounded-b">
                {selectedSheetName}
              </span>
              <span className="font-mono">
                {excelTotalRowNum ? `Highlighted: ${activeDiscrepancy.colLetter}${excelTotalRowNum}` : `Col ${activeDiscrepancy.colLetter}`}
              </span>
            </div>
          </aside>
        );
      })()}

      {activeDiscrepancy && sheetPreviewSnapshot && isSheetPanelCollapsed && (
        <button
          type="button"
          onClick={() => setIsSheetPanelCollapsed(false)}
          className="anim-fade max-xl:fixed max-xl:right-2 max-xl:top-1/2 max-xl:-translate-y-1/2 max-xl:z-[56] xl:h-[min(60vh,580px)] shrink-0 w-12 rounded-2xl bg-[#217346] hover:bg-[#1a5c38] text-white shadow-2xl flex flex-col items-center justify-center gap-2 py-4 cursor-pointer"
          title="Show the Excel sheet again"
        >
          <ChevronLeft className="w-5 h-5" />
          <FileSpreadsheet className="w-5 h-5" />
          <span className="text-sm font-bold [writing-mode:vertical-rl] rotate-180">Excel sheet</span>
        </button>
      )}

      {/* Prompt Dialog for Lumped Accumulated Depreciation */}
      {breakDownTargetId && (
        <BreakDownDepreciationDialog
          isOpen
          onClose={() => setBreakDownTargetId(null)}
          officeName={effectiveDivisionName}
          year={yearTargets.find((t) => t.id === breakDownTargetId)?.targetYear || selectedYear}
          lineItems={allLineItems || encodableItems}
          saved={uploadAmountsForTarget(breakDownTargetId)}
          onSave={(entries) => handleSaveBreakDown(breakDownTargetId, entries)}
          onAddAccount={onAddLineItem}
          savedLabel="In this upload"
          afterSaveText="Nothing is saved yet: check the statement, then save the upload as usual."
        />
      )}
      {isLumpedDepPromptOpen && lumpedDepRows.length > 0 && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs anim-overlay">
          <div className="anim-pop w-full max-w-lg bg-th-surface border-2 border-amber-400 dark:border-amber-600 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-xl font-bold text-th-text leading-snug">
                  Depreciation is one total in this file
                </h4>
                <p className="text-base text-th-muted mt-1">
                  It should be listed for each PPE account.
                </p>
              </div>
            </div>

            <div className="bg-th-subtle border border-th-border-strong rounded-xl px-4 py-3 space-y-2">
              {lumpedDepRows.map((r) => (
                <div key={r.rowId} className="text-base">
                  <div className="font-bold text-th-text">
                    Row {r.excelRowNumber}: &quot;{r.rawName}&quot;
                  </div>
                  <div className="font-mono text-th-muted tabular-nums">
                    {enabledTargets
                      .map((t) => {
                        const v = r.amountsByTargetId[t.id];
                        return v !== null && v !== undefined
                          ? `FY ${t.targetYear}: ₱${formatAccounting(v)}`
                          : null;
                      })
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
              ))}
            </div>

            <ul className="text-base text-th-text leading-relaxed space-y-1.5 list-disc pl-5">
              <li>It will be saved as one line in red: <strong>Aggregated Accumulated Depreciation</strong>.</li>
              <li>
                {tw('This office is')} <strong>{tw('left out of Region VI Consolidated')}</strong> {tw('and Compare Offices until')}
                depreciation is listed per PPE account.
              </li>
            </ul>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  const lumpedKey = `${fileName}::${selectedSheetName}::${lumpedDepRows
                    .map((r) => r.excelRowNumber)
                    .join(',')}`;
                  setDismissedLumpedKey(lumpedKey);
                  setIsLumpedDepPromptOpen(false);
                }}
                className="px-6 py-3 min-h-[48px] text-base font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover rounded-xl shadow-sm cursor-pointer transition-colors"
              >
                OK, continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
