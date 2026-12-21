import React, { useState, useMemo, useEffect } from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
import { printReviewCopy } from '../utils/statementPrint';
import { EmptyState } from './EmptyState';
import { singleOfficeHeaderLines } from '../utils/statementHeader';
import { getSubAccounts, useCollapsedParents } from '../hooks/useSubAccountCollapse';
import { useCondensedNotes } from '../hooks/useCondensedNotes';
import {
  Division,
  LineItemDefinition,
  FinancialDataStore,
  AggregationMetadataStore,
  DivisionAggregationRecord,
} from '../types/fs';
import { calculateReport } from '../utils/calculations';
import { calculateCashFlowsSummary, CashFlowsSummary } from '../utils/cashFlowCalculations';
import { calculateNetAssetsSummary } from '../utils/netAssetsCalculations';
import { accountBlockHover } from '../utils/accountBlocks';
import { ReportUpdates } from './ReportUpdates';
import { useStatementTextSize } from './StatementTextSize';
import { EditNetAssetsBalanceModal } from './EditNetAssetsBalanceModal';
import { CorrectionContext, CorrectableAmount, CorrectAmountDialog } from './CorrectAmounts';
import { BreakDownDepreciationDialog } from './BreakDownDepreciationDialog';
import { LineNoteMark, LineNoteProvider } from './LineNotes';
import { ConfirmModal } from './ConfirmModal';
import { useLockedYears } from '../utils/lockedYears';
import { arrangeStatementRows, isOtherReceivablesGroup, nextAccountBlock } from '../utils/statementRows';
import { setShowUacs, useEmptyLineChoices, useShowUacs } from '../utils/displaySettings';
import { UacsCode } from './UacsCode';
import { DisplayMenu, PrintMenu } from './ToolbarMenus';
import {
  calculateBudgetComparisonSummary,
  formatBudgetComparisonNumber,
  loadBudgetComparisonNotes,
  saveBudgetComparisonNotes,
} from '../utils/budgetComparisonCalculations';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { EARLIEST_YEAR, getComparativeYear } from '../utils/yearUtils';
import { AGGREGATED_ACCUMULATED_DEPRECIATION_ID } from '../data/defaultLineItems';
import { AccountingBalanceCheck } from './AccountingBalanceCheck';
import { useBalanceGuard } from './BalanceGuard';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { ExportExcelMenu } from './ExportExcelMenu';
import { TipsButton } from './TipsButton';
import {
  exportStatementToA4Excel,
  exportWholeDivisionToA4Excel,
} from '../utils/statementExcelBuilder';
import {
  buildCondensedPerformanceStructure,
} from '../utils/condensedPerformance';
import {
  CondensedCashFlowRowSpec,
  buildCondensedCashFlowsStructure,
} from '../utils/condensedCashFlows';
import {
  Printer,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  Info,
  AlertTriangle,
  Check,
  Pencil,
  Split,
} from 'lucide-react';

interface DivisionalFSViewProps {
  divisions: Division[];
  lineItems: LineItemDefinition[];
  selectedDivisionId: string;
  onSelectDivision?: (id: string) => void;
  selectedYear: string;
  onSelectYear?: (year: string) => void;
  dataStore: FinancialDataStore;
  aggregationStore?: AggregationMetadataStore;
  onSaveAmount?: (year: string, divisionId: string, lineItemId: string, amount: number) => void;
  /** Saves several amounts at once (with Undo); enables "Edit balances" on Net Assets/Equity. */
  onSaveBatchAmounts?: (year: string, divisionId: string, entries: { lineItemId: string; amount: number }[]) => void;
  /** Adds an account (used when breaking down combined depreciation). Returns the new id. */
  onAddLineItem?: (item: Omit<LineItemDefinition, 'id' | 'order'>, afterId?: string) => string;
  selectedStatement?: FinancialStatementType;
  onSelectStatement?: (stmt: FinancialStatementType) => void;
  /** Start in Condensed instead of Detailed (used when printing all statements). */
  initialCondensed?: boolean;
  /** Prints all five statements as one document. */
  onPrintAll?: (condensed: boolean) => void;
  /** Opens Encode & Upload Data (shown when there is nothing to report yet). */
  onGoToEntry?: () => void;
  /** Opens Settings → Change history. */
  onOpenHistory?: () => void;
}

export const DivisionalFSView: React.FC<DivisionalFSViewProps> = ({
  divisions,
  lineItems,
  selectedDivisionId,
  selectedYear,
  dataStore,
  aggregationStore,
  onSaveAmount,
  onSaveBatchAmounts,
  onAddLineItem,
  selectedStatement: controlledStatement,
  onSelectStatement,
  initialCondensed,
  onPrintAll,
  onGoToEntry,
  onSelectYear,
  onOpenHistory,
}) => {
  const [statementZoom] = useStatementTextSize('fs_view');
  const [editingNaBalance, setEditingNaBalance] = useState(false);
  const lockedYears = useLockedYears();
  // Correcting amounts on the report: off by default, turned on only after a warning
  const [correctionMode, setCorrectionMode] = useState(false);
  const [askCorrectionMode, setAskCorrectionMode] = useState(false);
  const [correctingItemId, setCorrectingItemId] = useState<string | null>(null);
  // Year whose combined (aggregated) depreciation is being broken down, if any
  const [breakDownYear, setBreakDownYear] = useState<string | null>(null);
  // Correction mode never carries over to another office or year, and stops if the year is locked
  useEffect(() => {
    setCorrectionMode(false);
    setCorrectingItemId(null);
    setBreakDownYear(null);
  }, [selectedDivisionId, selectedYear]);
  useEffect(() => {
    if (lockedYears.has(selectedYear)) setCorrectionMode(false);
  }, [lockedYears, selectedYear]);
  // Default: Remove zero balance items as requested
  const [hideZeroRows, setHideZeroRows] = useState(true);
  const showEmpty = useEmptyLineChoices();
  const isUacsOn = useShowUacs();
  const [showComparative, setShowComparative] = useState(true);
  const [isCondensed, setIsCondensed] = useState(initialCondensed ?? false);
  const [internalStatement, setInternalStatement] = useState<FinancialStatementType>('position');
  const selectedStatement = controlledStatement ?? internalStatement;
  const setSelectedStatement = onSelectStatement ?? setInternalStatement;
  const [isEditingJan1_2024, setIsEditingJan1_2024] = useState(false);
  const [jan1_2024Input, setJan1_2024Input] = useState('');

  useEffect(() => {
    setIsEditingJan1_2024(false);
  }, [selectedDivisionId, selectedYear, selectedStatement]);
  const [expandedAggRowIds, setExpandedAggRowIds] = useState<Record<string, boolean>>({});
  const [isAggNoticeExpanded, setIsAggNoticeExpanded] = useState(false);
  const [condensedNotes, setCondensedNote] = useCondensedNotes();
  const [collapsedParents, toggleCollapsedParent] = useCollapsedParents();

  const handleNoteChange = setCondensedNote;
  const [searchQuery, setSearchQuery] = useState('');

  // Automatic comparative year: selecting 2026 automatically compares with 2025!
  const priorYear = getComparativeYear(selectedYear);

  const currentDivision = divisions.find((d) => d.id === selectedDivisionId) || divisions[0];

  // Report for current year
  const reportCurrent = useMemo(() => {
    return calculateReport(lineItems, dataStore, selectedYear, selectedDivisionId);
  }, [lineItems, dataStore, selectedYear, selectedDivisionId]);

  // Report for comparative prior year
  const reportPrior = useMemo(() => {
    return calculateReport(lineItems, dataStore, priorYear, selectedDivisionId);
  }, [lineItems, dataStore, priorYear, selectedDivisionId]);

  // Asks before printing or exporting when the Balance Sheet doesn't balance.
  const balanceGuard = useBalanceGuard(reportCurrent, currentDivision?.name || tw('This office'));

  // Statement-scoped line items
  const statementLineItems = useMemo(() => {
    return lineItems.filter((item) => (item.statementType || 'position') === selectedStatement);
  }, [lineItems, selectedStatement]);
  const canShowUacs = !isCondensed && statementLineItems.some((i) => i.uacs);
  const showUacs = canShowUacs && isUacsOn;

  const cashFlowsSummaryCurrent = useMemo(() => {
    return calculateCashFlowsSummary(lineItems, dataStore, selectedYear, selectedDivisionId);
  }, [lineItems, dataStore, selectedYear, selectedDivisionId]);

  const cashFlowsSummaryPrior = useMemo(() => {
    return calculateCashFlowsSummary(lineItems, dataStore, priorYear, selectedDivisionId);
  }, [lineItems, dataStore, priorYear, selectedDivisionId]);

  const netAssetsSummaryCurrent = useMemo(() => {
    return calculateNetAssetsSummary(dataStore, selectedYear, selectedDivisionId);
  }, [dataStore, selectedYear, selectedDivisionId]);

  const netAssetsSummaryPrior = useMemo(() => {
    return calculateNetAssetsSummary(dataStore, priorYear, selectedDivisionId);
  }, [dataStore, priorYear, selectedDivisionId]);

  const budgetComparisonSummary = useMemo(() => {
    return calculateBudgetComparisonSummary(dataStore, selectedYear, selectedDivisionId);
  }, [dataStore, selectedYear, selectedDivisionId]);

  const [budgetComparisonNotes, setBudgetComparisonNotes] = useState<Record<string, string>>(() =>
    loadBudgetComparisonNotes(selectedYear, selectedDivisionId)
  );

  useEffect(() => {
    setBudgetComparisonNotes(loadBudgetComparisonNotes(selectedYear, selectedDivisionId));
  }, [selectedYear, selectedDivisionId, dataStore]);

  const handleBudgetComparisonNoteChange = (rowId: string, value: string) => {
    setBudgetComparisonNotes((prev) => {
      const next = { ...prev, [rowId]: value };
      saveBudgetComparisonNotes(selectedYear, selectedDivisionId, next);
      return next;
    });
  };

  const currAggMap = useMemo(() => {
    return aggregationStore?.[selectedYear]?.[selectedDivisionId] || {};
  }, [aggregationStore, selectedYear, selectedDivisionId]);

  const priorAggMap = useMemo(() => {
    return showComparative ? aggregationStore?.[priorYear]?.[selectedDivisionId] || {} : {};
  }, [aggregationStore, showComparative, priorYear, selectedDivisionId]);

  const savedAggItemsForStatement = useMemo(() => {
    return statementLineItems
      .map((item) => {
        const currVal = reportCurrent.values[item.id] || 0;
        const priorVal = showComparative ? reportPrior.values[item.id] || 0 : 0;
        const currRec = currVal !== 0 ? currAggMap[item.id] : undefined;
        const priorRec = priorVal !== 0 ? priorAggMap[item.id] : undefined;
        if (!currRec && !priorRec) return null;
        return { item, currRec, priorRec };
      })
      .filter(
        (
          entry
        ): entry is {
          item: LineItemDefinition;
          currRec: DivisionAggregationRecord | undefined;
          priorRec: DivisionAggregationRecord | undefined;
        } => entry !== null
      );
  }, [statementLineItems, reportCurrent.values, reportPrior.values, showComparative, currAggMap, priorAggMap]);

  const hasAggregatedDepCurr =
    Math.abs(reportCurrent.values[AGGREGATED_ACCUMULATED_DEPRECIATION_ID] || 0) >= 0.005;
  const hasAggregatedDepPrior =
    showComparative &&
    Math.abs(reportPrior.values[AGGREGATED_ACCUMULATED_DEPRECIATION_ID] || 0) >= 0.005;
  const hasAggregatedDep = hasAggregatedDepCurr || hasAggregatedDepPrior;
  // Breaking down combined depreciation: Region VI app only for now (the Fund Statements app is left as it is)
  const saveBreakDown = onSaveBatchAmounts;
  // The year the "Break down" button on the red line opens (this year first, unless it is finished)
  const breakDownTarget =
    hasAggregatedDepCurr && !lockedYears.has(selectedYear)
      ? selectedYear
      : hasAggregatedDepPrior && !lockedYears.has(priorYear)
      ? priorYear
      : null;

  // Visibility helpers to remove zero balances and filter by search query
  const isItemVisible = (item: LineItemDefinition) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matches = item.name.toLowerCase().includes(q) ||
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

  const isGroupVisible = (subgroups: { [subgroup: string]: LineItemDefinition[] }) => {
    return Object.values(subgroups).some((items) => items.some(isItemVisible));
  };

  const isSubgroupVisible = (items: LineItemDefinition[]) => {
    return items.some(isItemVisible);
  };

  // Group Statement of Financial Position line items hierarchically
  const sectionsHierarchy = useMemo(() => {
    type Tree = {
      [subsection: string]: {
        [group: string]: {
          [subgroup: string]: LineItemDefinition[];
        };
      };
    };

    const tree: Tree = {};

    lineItems
      .filter((item) => (item.statementType || 'position') === 'position')
      .forEach((item) => {
        const sub = item.subsection;
        const grp = item.group;
        const subgrp = item.subgroup || 'General';

        if (!tree[sub]) tree[sub] = {};
        if (!tree[sub][grp]) tree[sub][grp] = {};
        if (!tree[sub][grp][subgrp]) tree[sub][grp][subgrp] = [];

        tree[sub][grp][subgrp].push(item);
      });

    return tree;
  }, [lineItems]);

  const handlePrint = () => {
    if (selectedStatement === 'position') balanceGuard.guard(() => window.print(), 'printout');
    else window.print();
  };

  const handlePrintReview = () => {
    if (selectedStatement === 'position') balanceGuard.guard(printReviewCopy, 'printout');
    else printReviewCopy();
  };

  const formatFSNumber = (val: number, isContra?: boolean): string => {
    if (!val || Math.abs(val) < 0.005) return '-';
    if (isContra && val > 0) return `(${formatAccounting(val)})`;
    return formatAccounting(val);
  };

  const sumItemsNet = (items: LineItemDefinition[], report: ReturnType<typeof calculateReport>): number => {
    return items.reduce((sum, item) => {
      const v = report.values[item.id] || 0;
      return sum + (item.isContra ? -v : v);
    }, 0);
  };

  const sumSubgroupsNet = (
    subgroups: { [subgroup: string]: LineItemDefinition[] },
    report: ReturnType<typeof calculateReport>
  ): number => {
    return Object.values(subgroups).reduce((sum, items) => sum + sumItemsNet(items, report), 0);
  };


  const renderItemsWithNetValue = (items: LineItemDefinition[], indentClass: string, includeNetValue: boolean) => {
    const isAggregateContraGroup = isOtherReceivablesGroup(items);

    // Include non-zero items, plus any contra items whose preceding base asset(s) are visible
    const visibleItems: LineItemDefinition[] = [];
    let baseVisible = false;
    arrangeStatementRows(items, hideZeroRows, showEmpty, (i) =>
      (reportCurrent.values[i.id] || 0) !== 0 || (showComparative && (reportPrior.values[i.id] || 0) !== 0)
    ).forEach((item) => {
      const valCurr = reportCurrent.values[item.id] || 0;
      const valPrior = reportPrior.values[item.id] || 0;
      const isNonZero = valCurr !== 0 || (showComparative && valPrior !== 0);

      if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
        if (isNonZero) visibleItems.push(item);
        return;
      }

      if (!item.isContra) {
        const itemVisible = !hideZeroRows || isNonZero;
        baseVisible = isAggregateContraGroup ? (baseVisible || itemVisible) : itemVisible;
        if (itemVisible) visibleItems.push(item);
      } else {
        if (!hideZeroRows || isNonZero || baseVisible) {
          visibleItems.push(item);
        }
      }
    });

    const rows: React.ReactNode[] = [];
    let runningBaseCurr = 0;
    let runningBasePrior = 0;
    let hasContraForCurrentBase = false;
    let block = '';

    visibleItems.forEach((item, idx) => {
      block = nextAccountBlock(block, item, isAggregateContraGroup);
      const valCurr = reportCurrent.values[item.id] || 0;
      const valPrior = reportPrior.values[item.id] || 0;

      if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
        rows.push(
          <tr key={item.id} className="text-red-700 font-bold">
            <td className={`py-1 ${indentClass} text-red-700 font-bold`}>
              <div><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></div>
              <div className="text-[10pt] italic font-bold text-red-700">
                Notice: Temporary combined depreciation — breakdown per PPE pending (excluded from Consolidated FS)
              </div>
              {saveBreakDown && breakDownTarget && (
                <button
                  type="button"
                  onClick={() => setBreakDownYear(breakDownTarget)}
                  className="no-print mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 text-[10pt] not-italic font-bold rounded-md border border-red-700 text-red-700 bg-white hover:bg-red-50 cursor-pointer"
                >
                  <Split className="w-3.5 h-3.5" />
                  Break down into PPE accounts…
                </button>
              )}
            </td>
            <td className="py-1 px-4 text-right tabular-nums text-red-700 font-bold align-top">
              <CorrectableAmount itemId={item.id}>{formatFSNumber(valCurr, item.isContra)}</CorrectableAmount>
            </td>
            {showComparative && (
              <td className="py-1 px-4 text-right tabular-nums text-red-700 font-bold align-top">
                {formatFSNumber(valPrior, item.isContra)}
              </td>
            )}
          </tr>
        );
        return;
      }

      if (!item.isContra) {
        if (isAggregateContraGroup) {
          runningBaseCurr += valCurr;
          runningBasePrior += valPrior;
        } else {
          runningBaseCurr = valCurr;
          runningBasePrior = valPrior;
        }
        hasContraForCurrentBase = false;
      } else {
        runningBaseCurr -= valCurr;
        runningBasePrior -= valPrior;
        hasContraForCurrentBase = true;
      }

      rows.push(
        <tr key={item.id} data-block={block}>
          <td className={`py-0.5 ${indentClass}`}>
            <span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} />
          </td>
          <td className="py-0.5 px-4 text-right tabular-nums">
            <CorrectableAmount itemId={item.id}>{formatFSNumber(valCurr, item.isContra)}</CorrectableAmount>
          </td>
          {showComparative && (
            <td className="py-0.5 px-4 text-right tabular-nums">
              {formatFSNumber(valPrior, item.isContra)}
            </td>
          )}
        </tr>
      );

      if (includeNetValue && hasContraForCurrentBase) {
        const nextItem = visibleItems[idx + 1];
        if (!nextItem || !nextItem.isContra) {
          rows.push(
            <tr key={`${item.id}-net-value`} data-block={block}>
              <td className={`py-0.5 pb-2 ${indentClass}`}>
                Net Value
              </td>
              <td className="py-0.5 pb-2 px-4 text-right tabular-nums">
                {formatFSNumber(runningBaseCurr)}
              </td>
              {showComparative && (
                <td className="py-0.5 pb-2 px-4 text-right tabular-nums">
                  {formatFSNumber(runningBasePrior)}
                </td>
              )}
            </tr>
          );
          hasContraForCurrentBase = false;
          if (isAggregateContraGroup) {
            runningBaseCurr = 0;
            runningBasePrior = 0;
          }
        }
      }
    });

    return rows;
  };

  const renderNoPrintAggregationDetail = (itemId: string) => {
    const currVal = reportCurrent.values[itemId] || 0;
    const priorVal = showComparative ? reportPrior.values[itemId] || 0 : 0;
    const currRec = Math.abs(currVal) >= 0.005 ? currAggMap[itemId] : undefined;
    const priorRec = Math.abs(priorVal) >= 0.005 ? priorAggMap[itemId] : undefined;
    if (!currRec && !priorRec) return null;

    const isExpanded = Boolean(expandedAggRowIds[itemId]);
    const primaryRec = currRec || priorRec!;
    const anyWasAggregated = Boolean(currRec?.wasAggregated || priorRec?.wasAggregated);
    const maxComps = Math.max(currRec?.components.length || 0, priorRec?.components.length || 0);

    return (
      <div className="no-print mt-1 mb-1 font-sans">
        <button
          type="button"
          onClick={() =>
            setExpandedAggRowIds((prev) => ({
              ...prev,
              [itemId]: !prev[itemId],
            }))
          }
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 text-[11px] font-bold transition-colors cursor-pointer"
          title="View original father account amount and aggregated sub-items (hidden when printing)"
        >
          <Info className="w-3 h-3 text-sky-700 shrink-0" />
          <span>
            {primaryRec.aggregationReason === 'duplicate_entries'
              ? 'Notice: Aggregated from duplicate entries'
              : anyWasAggregated
              ? 'Notice: This account has been aggregated'
              : 'Notice: Parent matched sub-items'}
          </span>
          <span className="text-sky-700 font-semibold">
            ({maxComps} {primaryRec.aggregationReason === 'duplicate_entries' ? `entr${maxComps === 1 ? 'y' : 'ies'}` : `sub-item${maxComps === 1 ? '' : 's'}`})
          </span>
          {isExpanded ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
        </button>

        {isExpanded && (
          <div className="mt-1.5 p-2.5 rounded-lg bg-sky-50/95 border border-sky-300 text-sky-950 text-[11px] max-w-xl space-y-2 shadow-2xs">
            <div className="flex items-center justify-between gap-2 font-bold border-b border-sky-200 pb-1">
              <span>Aggregated Component Breakdown (No-Print App Notice)</span>
              {primaryRec.sourceFileName && (
                <span className="font-normal text-sky-800 truncate max-w-[180px]">
                  {primaryRec.sourceFileName}
                </span>
              )}
            </div>
            {primaryRec.aggregationNote && (
              <div className="text-sky-900 font-semibold">
                Note: {primaryRec.aggregationNote}
              </div>
            )}
            {[
              ...(currRec ? [{ year: selectedYear, rec: currRec }] : []),
              ...(priorRec ? [{ year: priorYear, rec: priorRec }] : []),
            ].map(({ year, rec }) => (
              <div key={`${itemId}-agg-yr-${year}`} className="space-y-0.5">
                <div className="font-bold text-sky-900 flex items-center justify-between gap-2">
                  <span>
                    FY {year} — {rec.wasAggregated ? 'Aggregated Total' : 'Parent Verified'}
                  </span>
                  <span className="font-mono">₱ {formatAccounting(rec.totalAmount)}</span>
                </div>
                {rec.components.map((comp, idx) => (
                  <div
                    key={`${itemId}-${year}-comp-${idx}`}
                    className={`flex items-center justify-between gap-2 pl-2 ${
                      comp.isParentOriginal ? 'text-sky-950 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    <span className="truncate">
                      {comp.label}
                      {comp.excelRowNumber ? ` (Row ${comp.excelRowNumber})` : ''}
                    </span>
                    <span className="font-mono font-semibold shrink-0">₱ {formatAccounting(comp.amount)}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const getExcelExportBaseParams = () => ({
    mode: 'divisional' as const,
    selectedYear,
    priorYear,
    showComparative,
    isCondensed,
    hideZeroRows,
    searchQuery,
    divisionId: selectedDivisionId,
    divisionName: currentDivision?.name || '',
    lineItems,
    reportCurrent,
    reportPrior,
    cashFlowsSummaryCurrent,
    cashFlowsSummaryPrior,
    netAssetsSummaryCurrent,
    netAssetsSummaryPrior,
    budgetComparisonSummary,
    budgetComparisonNotes,
    condensedNotes,
    hasAggregatedDep,
    sectionsHierarchy,
  });

  const handleExportCurrentStatementExcel = () => {
    exportStatementToA4Excel({
      ...getExcelExportBaseParams(),
      selectedStatement,
      statementLineItems,
    });
  };

  const handleExportWholeDivisionExcel = () => {
    exportWholeDivisionToA4Excel(getExcelExportBaseParams());
  };

  const correctionContext = { active: correctionMode, pick: setCorrectingItemId };
  const correctingItem = correctingItemId ? lineItems.find((i) => i.id === correctingItemId) ?? null : null;
  const yearIsLocked = lockedYears.has(selectedYear);

  return (
    <CorrectionContext.Provider value={correctionContext}>
    <LineNoteProvider year={selectedYear} scope={selectedDivisionId} reportName={currentDivision?.name || tw('This office')}>
    <div className="w-full space-y-5">
      {balanceGuard.modal}
      <ConfirmModal
        isOpen={askCorrectionMode}
        variant="warning"
        title="Correct amounts on the report?"
        message={`Amounts are normally typed or uploaded on Encode & Upload Data. A correction made here replaces the saved amount for ${currentDivision?.name || tw('this office')}, FY ${selectedYear}, and changes every total and statement that uses it. Each correction shows the old and new amounts and asks you to confirm before it is saved.`}
        confirmLabel="Turn on correction mode"
        cancelLabel="Go back"
        onConfirm={() => {
          setAskCorrectionMode(false);
          setCorrectionMode(true);
        }}
        onCancel={() => setAskCorrectionMode(false)}
      />
      {onSaveBatchAmounts && (
        <CorrectAmountDialog
          item={correctingItem}
          officeName={currentDivision?.name || tw('This office')}
          year={selectedYear}
          savedAmount={dataStore[selectedYear]?.[selectedDivisionId]?.[correctingItemId ?? ''] ?? 0}
          priorAmount={dataStore[String(Number(selectedYear) - 1)]?.[selectedDivisionId]?.[correctingItemId ?? '']}
          onClose={() => setCorrectingItemId(null)}
          onSave={(itemId, amount) => onSaveBatchAmounts(selectedYear, selectedDivisionId, [{ lineItemId: itemId, amount }])}
        />
      )}
      {saveBreakDown && (
        <BreakDownDepreciationDialog
          isOpen={breakDownYear !== null}
          onClose={() => setBreakDownYear(null)}
          officeName={currentDivision?.name || tw('This office')}
          year={breakDownYear ?? selectedYear}
          lineItems={lineItems}
          saved={dataStore[breakDownYear ?? selectedYear]?.[selectedDivisionId] || {}}
          onSave={(entries) => saveBreakDown(breakDownYear ?? selectedYear, selectedDivisionId, entries)}
          onAddAccount={onAddLineItem}
        />
      )}
      {onSaveBatchAmounts && (
        <EditNetAssetsBalanceModal
          isOpen={editingNaBalance}
          onClose={() => setEditingNaBalance(false)}
          officeName={currentDivision?.name || tw('This office')}
          year={selectedYear}
          priorYear={priorYear}
          summary={netAssetsSummaryCurrent}
          equityThisYear={Math.abs(reportCurrent.totalEquity) >= 0.005 ? reportCurrent.totalEquity : null}
          equityPriorYear={Math.abs(reportPrior.totalEquity) >= 0.005 ? reportPrior.totalEquity : null}
          firstYearOpening={dataStore[String(EARLIEST_YEAR)]?.[selectedDivisionId]?.['na-beg-balance'] ?? 0}
          lockedYears={lockedYears}
          onSave={(c) => onSaveBatchAmounts(c.year, selectedDivisionId, [{ lineItemId: c.lineItemId, amount: c.amount }])}
        />
      )}
      <div className="@container w-full space-y-5">
      {/* Control Toolbar (No-Print) */}
      <div className="civic-card p-4 sm:p-5 space-y-3 no-print transition-colors">
        {/* One calm row: find, detailed/condensed, display settings; export and print on the right */}
        <div data-toolbar="main" className="flex flex-wrap items-center gap-2.5">
            <div className="relative basis-full sm:basis-56 grow min-w-0 sm:max-w-sm">
              <Search className="w-4 h-4 text-th-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find account in sheet..."
                className="w-full min-h-[40px] pl-9 pr-8 py-1.5 text-sm font-medium text-th-text bg-th-input border border-th-border-strong rounded-lg focus:outline-hidden focus:border-th-accent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-th-muted hover:text-th-text cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {(selectedStatement === 'position' ||
              selectedStatement === 'performance' ||
              selectedStatement === 'cash_flows') && (
              <div className="inline-flex flex-wrap max-w-full p-1 bg-th-subtle border border-th-border rounded-lg">
                <button
                  type="button"
                  onClick={() => setIsCondensed(false)}
                  className={`min-h-[30px] px-3 py-1 text-sm font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    !isCondensed
                      ? 'bg-th-primary text-th-primary-fg shadow-2xs'
                      : 'text-th-muted hover:text-th-text'
                  }`}
                >
                  Detailed
                </button>
                <button
                  type="button"
                  onClick={() => setIsCondensed(true)}
                  className={`min-h-[30px] px-3 py-1 text-sm font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isCondensed
                      ? 'bg-th-primary text-th-primary-fg shadow-2xs'
                      : 'text-th-muted hover:text-th-text'
                  }`}
                >
                  Condensed
                </button>
              </div>
            )}

            <DisplayMenu
              showZeroRows={
                selectedStatement !== 'budget_comparison'
                  ? { checked: !hideZeroRows, onChange: (show) => setHideZeroRows(!show) }
                  : undefined
              }
              showUacs={canShowUacs ? { checked: isUacsOn, onChange: setShowUacs } : undefined}
              showPrior={{ checked: showComparative, onChange: setShowComparative, year: priorYear }}
            />

            <TipsButton heading="Report Controls">
              <p>
                Switch between <strong className="text-th-text">Detailed</strong> (every account) and <strong className="text-th-text">Condensed</strong> (main group totals only).
              </p>
              <p>
                <>Click <strong className="text-th-text">Print</strong> and choose this statement, all five, or a large-print copy.</>
              </p>
            </TipsButton>

            <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            <ExportExcelMenu
              selectedStatement={selectedStatement}
              isCondensed={isCondensed}
              mode="divisional"
              divisionName={currentDivision?.name}
              onExportCurrent={() =>
                selectedStatement === 'position'
                  ? balanceGuard.guard(handleExportCurrentStatementExcel, 'Excel file')
                  : handleExportCurrentStatementExcel()
              }
              onExportWhole={() => balanceGuard.guard(handleExportWholeDivisionExcel, 'Excel file')}
            />
            <PrintMenu
              officialLabel="Print official copy"
              onPrintOfficial={handlePrint}
              onPrintReading={handlePrintReview}
              statementName={`${currentDivision?.name || 'This office'} · FY ${selectedYear}`}
              onPrintAll={onPrintAll ? () => balanceGuard.guard(() => onPrintAll(isCondensed), 'printout') : undefined}
            />
            </div>
        </div>

        {/* Compact Section Jumps */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-th-border text-xs font-semibold text-th-muted">
          <div className="hidden sm:flex flex-wrap items-center gap-2">
          {selectedStatement === 'position' && (
            <>
              <a href="#assets-section" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Assets</a>
              <span aria-hidden="true">·</span>
              <a href="#liabilities-section" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Liabilities</a>
              <span aria-hidden="true">·</span>
              <a href="#equity-section" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Equity</a>
            </>
          )}
          {selectedStatement === 'performance' && (
            <>
              <a href="#div-revenue-section" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Revenue</a>
              <span aria-hidden="true">·</span>
              <a href="#div-expenses-section" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Operating Expenses</a>
              <span aria-hidden="true">·</span>
              <a href="#div-surplus-section" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Surplus/(Deficit)</a>
            </>
          )}
          {selectedStatement === 'cash_flows' && (
            <>
              <a href="#div-cf-operating" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Operating</a>
              <span aria-hidden="true">·</span>
              <a href="#div-cf-investing" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Investing</a>
              <span aria-hidden="true">·</span>
              <a href="#div-cf-financing" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Financing</a>
              <span aria-hidden="true">·</span>
              <a href="#div-cf-reconciliation" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Cash Reconciliation</a>
            </>
          )}
          {selectedStatement === 'net_assets' && (
            <>
              <a href="#div-na-beginning" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Restated Balance</a>
              <span aria-hidden="true">·</span>
              <a href="#div-na-changes" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Calendar Year Changes</a>
              <span aria-hidden="true">·</span>
              <a href="#div-na-ending" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Ending Balance</a>
            </>
          )}
          {selectedStatement === 'budget_comparison' && (
            <>
              <a href="#div-bc-receipts" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Receipts</a>
              <span aria-hidden="true">·</span>
              <a href="#div-bc-payments" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Payments</a>
              <span aria-hidden="true">·</span>
              <a href="#div-bc-net" className="text-th-text hover:text-th-accent-text hover:underline px-1 whitespace-nowrap">Net Receipts/Payment</a>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span>Editable Notes</span>
                <TipsButton>
                  <p>
                    Click a light-blue box (✎) in the <strong className="text-th-text font-semibold">Notes</strong> column and type a note reference. The boxes don't show when printed.
                  </p>
                </TipsButton>
              </span>
            </>
          )}
          {isCondensed && (selectedStatement === 'position' || selectedStatement === 'performance') && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span>Editable Notes</span>
                <TipsButton>
                  <p>
                    Click a light-blue box (✎) in the <strong className="text-th-text font-semibold">Note</strong> column and type, for example 6 or 6a. Notes are shared: the same note shows on every {tw('office')}'s report and on the consolidated report. The boxes don't show when printed.
                  </p>
                </TipsButton>
              </span>
            </>
          )}
          </div>
          {onSaveBatchAmounts && (
            <div className="ml-auto">
              {selectedStatement === 'net_assets' ? (
                <button
                  type="button"
                  onClick={() => setEditingNaBalance(true)}
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-2 rounded-md text-sm font-semibold text-th-muted hover:text-th-text hover:bg-th-subtle underline underline-offset-4 decoration-th-border-strong cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  Edit balances…
                </button>
              ) : correctionMode ? (
                <button
                  type="button"
                  onClick={() => setCorrectionMode(false)}
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-md text-sm font-bold text-white bg-amber-600 hover:bg-amber-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  Stop correcting
                </button>
              ) : (
                <button
                  type="button"
                  disabled={yearIsLocked}
                  onClick={() => setAskCorrectionMode(true)}
                  title={yearIsLocked ? `FY ${selectedYear} is locked. Unlock it in Settings to correct amounts.` : 'Correct a saved amount on this report'}
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-2 rounded-md text-sm font-semibold text-th-muted hover:text-th-text hover:bg-th-subtle underline underline-offset-4 decoration-th-border-strong cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  Correct an amount…
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Persistent App-Only Notice for Aggregated Accounts (No-Print) */}
      {savedAggItemsForStatement.length > 0 && (
        <div className="no-print p-3.5 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/35 text-sky-950 dark:text-sky-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 text-sm">
              <Info className="w-4 h-4 text-sky-700 dark:text-sky-300 shrink-0" />
              <span>
                <strong>{savedAggItemsForStatement.length} aggregated account{savedAggItemsForStatement.length === 1 ? '' : 's'}</strong>{' '}
                consolidated from sub-items (screen-only notice).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsAggNoticeExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/90 dark:bg-slate-900/70 border border-sky-300 dark:border-sky-700 text-xs font-bold text-sky-900 dark:text-sky-200 hover:bg-white dark:hover:bg-slate-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isAggNoticeExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{isAggNoticeExpanded ? 'Hide Breakdown' : 'Breakdown'}</span>
            </button>
          </div>

          {isAggNoticeExpanded && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-sky-200 dark:border-sky-800/80">
              {savedAggItemsForStatement.map(({ item, currRec, priorRec }) => (
                <div
                  key={`fs-banner-${item.id}`}
                  className="p-3 rounded-lg bg-white/90 dark:bg-slate-900/60 border border-sky-200 dark:border-sky-800 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 font-bold text-sky-950 dark:text-sky-100">
                    <span>{item.name}</span>
                    <span className="text-[11px] font-medium text-sky-800 dark:text-sky-300">
                      {(currRec?.wasAggregated || priorRec?.wasAggregated)
                        ? 'Aggregated'
                        : 'Sub-items'}
                    </span>
                  </div>
                  {[
                    ...(currRec ? [{ year: selectedYear, rec: currRec }] : []),
                    ...(priorRec ? [{ year: priorYear, rec: priorRec }] : []),
                  ].map(({ year, rec }) => (
                    <div key={`fs-banner-${item.id}-${year}`} className="space-y-0.5 pt-1 border-t border-sky-100 dark:border-sky-900/60">
                      <div className="flex items-center justify-between gap-2 font-bold text-sky-900 dark:text-sky-200">
                        <span>FY {year} Total</span>
                        <span className="font-mono tabular-nums">₱ {formatAccounting(rec.totalAmount)}</span>
                      </div>
                      {rec.components.map((comp, idx) => (
                        <div
                          key={`fs-banner-${item.id}-${year}-${idx}`}
                          className={`flex items-center justify-between gap-2 pl-2 ${
                            comp.isParentOriginal ? 'text-sky-900 dark:text-sky-200 font-semibold' : 'text-th-muted'
                          }`}
                        >
                          <span className="truncate">
                            {comp.label}
                            {comp.excelRowNumber ? ` (Row ${comp.excelRowNumber})` : ''}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-th-text shrink-0">₱ {formatAccounting(comp.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Temporary Aggregated Accumulated Depreciation Notice (No-Print) */}
      {selectedStatement === 'position' && hasAggregatedDep && (
        <div className="no-print p-3.5 rounded-xl border border-red-300 dark:border-red-800 bg-red-50/90 dark:bg-red-950/40 text-red-900 dark:text-red-100 flex items-start gap-2.5 text-sm">
          <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <strong>Excluded from Consolidated Reports:</strong>{' '}
            {currentDivision?.name} uses a combined <strong>Aggregated Accumulated Depreciation</strong> balance until a per-PPE breakdown is provided.
            {saveBreakDown && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {[
                  ...(hasAggregatedDepCurr ? [selectedYear] : []),
                  ...(hasAggregatedDepPrior ? [priorYear] : []),
                ].map((y) =>
                  lockedYears.has(y) ? (
                    <span key={y} className="text-sm text-red-800 dark:text-red-200">
                      FY {y} is marked finished. Unlock it in Settings to break it down.
                    </span>
                  ) : (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setBreakDownYear(y)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg bg-red-700 hover:bg-red-800 text-white shadow-sm cursor-pointer"
                    >
                      <Split className="w-4 h-4" />
                      Break down into PPE accounts (FY {y})
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Prominent Accounting Balance Check (No-Print) */}
      {selectedStatement === 'position' && (
        <div className="no-print">
          <AccountingBalanceCheck
            totalAssets={reportCurrent.totalAssets}
            totalLiabilities={reportCurrent.totalLiabilities}
            totalEquity={reportCurrent.totalEquity}
          />
        </div>
      )}

      {/* Official Financial Statement Document Container */}
            {onGoToEntry && !Object.values(dataStore[selectedYear]?.[selectedDivisionId] || {}).some((v) => typeof v === 'number' && Math.abs(v) >= 0.005) && (
        <EmptyState
          title={`No amounts saved for ${currentDivision?.name || tw('this office')}, FY ${selectedYear} yet`}
          body={tw("Upload the office's Excel statement or type the amounts, and the report fills in here.")}
          actionLabel={IS_FUNDS_APP ? 'Go to Encode & Upload Data' : "Upload this office's statement"}
          onAction={onGoToEntry}
        />
      )}
      {correctionMode && (
        <div role="status" className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-950/40 px-4 py-3">
          <span className="flex items-start gap-2 text-sm sm:text-base font-bold text-amber-900 dark:text-amber-100">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            Correction mode is on for {currentDivision?.name}, FY {selectedYear}. Click an amount in the {selectedYear} column to correct it.
          </span>
          <button
            type="button"
            onClick={() => setCorrectionMode(false)}
            className="min-h-[40px] px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold cursor-pointer"
          >
            Turn off
          </button>
        </div>
      )}
      <ReportUpdates
        dataStore={dataStore}
        year={selectedYear}
        priorYear={priorYear}
        officeId={selectedDivisionId}
        officeName={currentDivision?.name || tw('this office')}
        onOpenHistory={onOpenHistory}
        onEncodePriorYear={
          onGoToEntry && onSelectYear
            ? () => {
                onSelectYear(priorYear);
                onGoToEntry();
              }
            : undefined
        }
      />
      <div {...accountBlockHover} key={`${selectedStatement}-${isCondensed}`} style={{ '--fs-view-zoom': statementZoom } as React.CSSProperties} data-statement={selectedStatement} className="anim-fade fs-paper bg-white text-black p-4 sm:p-8 lg:p-12 rounded-sm shadow-lg ring-1 ring-black/10 dark:ring-white/15 font-['Times_New_Roman',Times,serif] text-[12pt] leading-snug print:p-0 print:shadow-none print:ring-0">
        <div className="fs-review-label">Review copy – not for submission</div>
        {/* Document Header */}
        <div className="text-center mb-8">
          {singleOfficeHeaderLines({
            officeName: currentDivision?.name || '',
            statement: selectedStatement,
            isCondensed,
            year: selectedYear,
            priorYear,
            showComparative,
          }).map((line) => (
            <div key={line} className="text-base font-bold">
              {line}
            </div>
          ))}
        </div>

        {/* Statement Body Table */}
        {selectedStatement === 'performance' ? (
          isCondensed ? (
            (() => {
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

              const currTotalRev = condensedPerf.getTotalRevenue(reportCurrent);
              const priorTotalRev = condensedPerf.getTotalRevenue(reportPrior);
              const currTotalExp = condensedPerf.getTotalExpenses(reportCurrent);
              const priorTotalExp = condensedPerf.getTotalExpenses(reportPrior);
              const currOpSurplus = condensedPerf.getOperatingSurplus(reportCurrent);
              const priorOpSurplus = condensedPerf.getOperatingSurplus(reportPrior);
              const currNetSub = condensedPerf.getNetSubsidy(reportCurrent);
              const priorNetSub = condensedPerf.getNetSubsidy(reportPrior);
              const currOtherOp = condensedPerf.getOtherOperatingIncome(reportCurrent);
              const priorOtherOp = condensedPerf.getOtherOperatingIncome(reportPrior);
              const currFinalSurplus = condensedPerf.getNetSurplus(reportCurrent);
              const priorFinalSurplus = condensedPerf.getNetSurplus(reportPrior);

              const showNetSubsidy =
                matchesSearch('Net Financial Assistance/Subsidy', condensedPerf.trItems) &&
                (!hideZeroRows ||
                  Math.abs(currNetSub) >= 0.005 ||
                  (showComparative && Math.abs(priorNetSub) >= 0.005) ||
                  condensedPerf.trItems.some(isItemVisible));

              const showOtherOp =
                matchesSearch('Other Operating Income', [
                  ...condensedPerf.nonOpItems,
                  ...condensedPerf.lossItems,
                ]) &&
                (!hideZeroRows ||
                  Math.abs(currOtherOp) >= 0.005 ||
                  (showComparative && Math.abs(priorOtherOp) >= 0.005) ||
                  condensedPerf.nonOpItems.some(isItemVisible) ||
                  condensedPerf.lossItems.some(isItemVisible));

              const colCount = showComparative ? 4 : 3;

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12pt] border-collapse">
                    <thead>
                      <tr>
                        <th className="py-1.5 pr-4 w-1/2"></th>
                        <th className="py-1.5 px-3 text-center font-bold w-16 border-b border-black">
                          Note
                        </th>
                        <th className="py-1.5 px-4 text-center font-bold border-b border-black">
                          {selectedYear}
                        </th>
                        {showComparative && (
                          <th className="py-1.5 px-4 text-center font-bold border-b border-black">
                            {priorYear}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      <tr id="div-revenue-section">
                        <td colSpan={colCount} className="pt-4 pb-1 font-bold">
                          Revenue
                        </td>
                      </tr>
                      {condensedPerf.revenueRows.map((row) => {
                        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
                        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (
                          hideZeroRows &&
                          Math.abs(currVal) < 0.005 &&
                          (!showComparative || Math.abs(priorVal) < 0.005)
                        ) {
                          return null;
                        }
                        return (
                          <tr key={row.key}>
                            <td className="py-0.5 pl-8">{row.label}</td>
                            <td className="py-0.5 px-1 text-center font-bold">
                              <input
                                type="text"
                                value={condensedNotes[row.noteKey] ?? ''}
                                onChange={(e) => handleNoteChange(row.noteKey, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="✎"
                                title="Click to type a note, for example 6 or 6a"
                                className="fs-note-input text-center font-bold text-black fs-note-box"
                                aria-label={`Note for ${row.label}`}
                              />
                            </td>
                            <td className="py-0.5 px-4 text-right tabular-nums">
                              {formatFSNumber(currVal)}
                            </td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                {formatFSNumber(priorVal)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {condensedPerf.extraRevenueRows.map((row) => {
                        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
                        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (
                          Math.abs(currVal) < 0.005 &&
                          (!showComparative || Math.abs(priorVal) < 0.005)
                        ) {
                          return null;
                        }
                        return (
                          <tr key={row.key}>
                            <td className="py-0.5 pl-8">{row.label}</td>
                            <td className="py-0.5 px-1 text-center font-bold">
                              <input
                                type="text"
                                value={condensedNotes[row.noteKey] ?? ''}
                                onChange={(e) => handleNoteChange(row.noteKey, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="✎"
                                title="Click to type a note, for example 6 or 6a"
                                className="fs-note-input text-center font-bold text-black fs-note-box"
                                aria-label={`Note for ${row.label}`}
                              />
                            </td>
                            <td className="py-0.5 px-4 text-right tabular-nums">
                              {formatFSNumber(currVal)}
                            </td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                {formatFSNumber(priorVal)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      <tr>
                        <td className="pt-1 pb-3 pl-8 font-bold">Total Revenue</td>
                        <td></td>
                        <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-b border-black">
                          {formatFSNumber(currTotalRev)}
                        </td>
                        {showComparative && (
                          <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-b border-black">
                            {formatFSNumber(priorTotalRev)}
                          </td>
                        )}
                      </tr>

                      <tr id="div-expenses-section">
                        <td colSpan={colCount} className="pt-2 pb-1 font-bold">
                          Less: Current Operating Expenses
                        </td>
                      </tr>
                      {condensedPerf.expenseRows.map((row) => {
                        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
                        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (
                          hideZeroRows &&
                          Math.abs(currVal) < 0.005 &&
                          (!showComparative || Math.abs(priorVal) < 0.005)
                        ) {
                          return null;
                        }
                        return (
                          <tr key={row.key}>
                            <td className="py-0.5 pl-8">{row.label}</td>
                            <td className="py-0.5 px-1 text-center font-bold">
                              <input
                                type="text"
                                value={condensedNotes[row.noteKey] ?? ''}
                                onChange={(e) => handleNoteChange(row.noteKey, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="✎"
                                title="Click to type a note, for example 6 or 6a"
                                className="fs-note-input text-center font-bold text-black fs-note-box"
                                aria-label={`Note for ${row.label}`}
                              />
                            </td>
                            <td className="py-0.5 px-4 text-right tabular-nums">
                              {formatFSNumber(currVal)}
                            </td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                {formatFSNumber(priorVal)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {condensedPerf.extraExpenseRows.map((row) => {
                        const currVal = condensedPerf.sumItemsNet(row.items, reportCurrent);
                        const priorVal = condensedPerf.sumItemsNet(row.items, reportPrior);
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (
                          Math.abs(currVal) < 0.005 &&
                          (!showComparative || Math.abs(priorVal) < 0.005)
                        ) {
                          return null;
                        }
                        return (
                          <tr key={row.key}>
                            <td className="py-0.5 pl-8">{row.label}</td>
                            <td className="py-0.5 px-1 text-center font-bold">
                              <input
                                type="text"
                                value={condensedNotes[row.noteKey] ?? ''}
                                onChange={(e) => handleNoteChange(row.noteKey, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="✎"
                                title="Click to type a note, for example 6 or 6a"
                                className="fs-note-input text-center font-bold text-black fs-note-box"
                                aria-label={`Note for ${row.label}`}
                              />
                            </td>
                            <td className="py-0.5 px-4 text-right tabular-nums">
                              {formatFSNumber(currVal)}
                            </td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                {formatFSNumber(priorVal)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      <tr>
                        <td className="pt-1 pb-3 pl-8 font-bold">
                          Total Current Operating Expenses
                        </td>
                        <td></td>
                        <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-b border-black">
                          {formatFSNumber(currTotalExp)}
                        </td>
                        {showComparative && (
                          <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-b border-black">
                            {formatFSNumber(priorTotalExp)}
                          </td>
                        )}
                      </tr>

                      <tr id="div-surplus-section">
                        <td className="pt-2 pb-3 font-bold">
                          Surplus/(Deficit) from Current Operations
                        </td>
                        <td></td>
                        <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-b border-black">
                          {formatFSNumber(currOpSurplus)}
                        </td>
                        {showComparative && (
                          <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-b border-black">
                            {formatFSNumber(priorOpSurplus)}
                          </td>
                        )}
                      </tr>

                      {showNetSubsidy && (
                        <tr>
                          <td className="pt-2 pb-0.5 pl-8">
                            Net Financial Assistance/Subsidy
                          </td>
                          <td className="pt-2 pb-0.5 px-1 text-center font-bold">
                            <input
                              type="text"
                              value={condensedNotes['Net Financial Assistance/Subsidy'] ?? ''}
                              onChange={(e) =>
                                handleNoteChange('Net Financial Assistance/Subsidy', e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                              }}
                              placeholder="✎"
                              title="Click to type a note, for example 6 or 6a"
                              className="fs-note-input text-center font-bold text-black fs-note-box"
                              aria-label="Note for Net Financial Assistance/Subsidy"
                            />
                          </td>
                          <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                            {formatFSNumber(currNetSub)}
                          </td>
                          {showComparative && (
                            <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                              {formatFSNumber(priorNetSub)}
                            </td>
                          )}
                        </tr>
                      )}

                      {showOtherOp && (
                        <tr>
                          <td className="py-0.5 pb-3 pl-8">Other Operating Income</td>
                          <td className="py-0.5 pb-3 px-1 text-center font-bold">
                            <input
                              type="text"
                              value={condensedNotes['Other Operating Income'] ?? ''}
                              onChange={(e) =>
                                handleNoteChange('Other Operating Income', e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                              }}
                              placeholder="✎"
                              title="Click to type a note, for example 6 or 6a"
                              className="fs-note-input text-center font-bold text-black fs-note-box"
                              aria-label="Note for Other Operating Income"
                            />
                          </td>
                          <td className="py-0.5 pb-3 px-4 text-right font-bold tabular-nums">
                            {formatFSNumber(currOtherOp)}
                          </td>
                          {showComparative && (
                            <td className="py-0.5 pb-3 px-4 text-right font-bold tabular-nums">
                              {formatFSNumber(priorOtherOp)}
                            </td>
                          )}
                        </tr>
                      )}

                      <tr>
                        <td className="pt-3 pb-3 font-bold">
                          Surplus/(Deficit) for the period
                        </td>
                        <td></td>
                        <td className="pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                          {formatFSNumber(currFinalSurplus)}
                        </td>
                        {showComparative && (
                          <td className="pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                            {formatFSNumber(priorFinalSurplus)}
                          </td>
                        )}
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()
          ) : (
            (() => {
              const perfItems = statementLineItems;
              const revItems = perfItems.filter((i) => i.section === 'REVENUE');
              const expItems = perfItems.filter((i) => i.section === 'EXPENSES');
              const trItems = perfItems.filter((i) => i.section === 'TRANSFERS');
              const trFromItems = trItems.filter((i) => !i.group.startsWith('Less:'));
              const trToItems = trItems.filter((i) => i.group.startsWith('Less:'));
              const nonOpItems = perfItems.filter((i) => i.section === 'NON_OPERATING');
              const lossItems = perfItems.filter((i) => i.section === 'LOSSES');

            const groupByKey = (
              items: LineItemDefinition[],
              getKey: (it: LineItemDefinition) => string
            ) => {
              const map = new Map<string, LineItemDefinition[]>();
              items.forEach((it) => {
                const key = getKey(it);
                const list = map.get(key) || [];
                list.push(it);
                map.set(key, list);
              });
              return Array.from(map.entries());
            };

            const revGroups = groupByKey(revItems, (i) => i.group);
            const expGroups = groupByKey(expItems, (i) => i.group);
            const nonOpSubgroups = groupByKey(nonOpItems, (i) => i.subgroup || i.group);

            const sumLossAbs = (report: ReturnType<typeof calculateReport>) =>
              lossItems.reduce((sum, item) => sum + Math.abs(report.values[item.id] || 0), 0);

            const getNetTransfers = (report: ReturnType<typeof calculateReport>) =>
              sumItemsNet(trFromItems, report) - sumItemsNet(trToItems, report);

            const perfColSpan = showComparative ? 3 : 2;

            const renderPerfGroupWithSubgroups = (
              groupName: string,
              items: LineItemDefinition[],
              groupIndentClass: string,
              subgroupIndentClass: string,
              leafIndentClassNoSub: string,
              leafIndentClassWithSub: string,
              showGroupTotalRow: boolean
            ) => {
              const subgroups = groupByKey(items, (i) => i.subgroup || '__NONE__');
              const hasRealSubgroups = subgroups.some(([sg]) => sg !== '__NONE__');

              return (
                <React.Fragment key={groupName}>
                  <tr>
                    <td
                      className={`pt-2 pb-1 ${groupIndentClass} ${
                        isCondensed ? 'font-normal' : 'font-bold'
                      }`}
                    >
                      {groupName}
                    </td>
                    <td
                      className={`pt-2 pb-1 px-4 text-right tabular-nums ${
                        isCondensed ? 'font-normal' : 'font-bold'
                      }`}
                    >
                      {isCondensed || !hasRealSubgroups
                        ? formatFSNumber(sumItemsNet(items, reportCurrent))
                        : ''}
                    </td>
                    {showComparative && (
                      <td
                        className={`pt-2 pb-1 px-4 text-right tabular-nums ${
                          isCondensed ? 'font-normal' : 'font-bold'
                        }`}
                      >
                        {isCondensed || !hasRealSubgroups
                          ? formatFSNumber(sumItemsNet(items, reportPrior))
                          : ''}
                      </td>
                    )}
                  </tr>

                  {!isCondensed &&
                    subgroups.map(([sgName, sgItems]) => {
                      const visSgItems = sgItems.filter(isItemVisible);
                      if (hideZeroRows && visSgItems.length === 0) return null;
                      const isSubheader = sgName !== '__NONE__';
                      return (
                        <React.Fragment key={`${groupName}__${sgName}`}>
                          {isSubheader && (
                            <tr>
                              <td
                                colSpan={perfColSpan}
                                className={`pt-1.5 pb-0.5 ${subgroupIndentClass} font-semibold`}
                              >
                                {sgName}
                              </td>
                            </tr>
                          )}
                          {(() => {
                            const subAccounts = getSubAccounts(sgItems);
                            const parentOf = new Map<string, string>();
                            subAccounts.forEach((kids, pid) => kids.forEach((k) => parentOf.set(k.id, pid)));
                            const shownItems = sgItems.filter(
                              (i) => isItemVisible(i) || (subAccounts.get(i.id) || []).some(isItemVisible)
                            );
                            return shownItems.map((item) => {
                              const parentId = parentOf.get(item.id);
                              if (parentId && collapsedParents.has(parentId) && shownItems.some((i) => i.id === parentId)) {
                                return null;
                              }
                              const kids = (subAccounts.get(item.id) || []).filter(isItemVisible);
                              const isCollapsed = kids.length > 0 && collapsedParents.has(item.id);
                              const amountOf = (rep: typeof reportCurrent) =>
                                (rep.values[item.id] || 0) +
                                (isCollapsed ? kids.reduce((acc, k) => acc + (rep.values[k.id] || 0), 0) : 0);
                              const isChildRow = Boolean(parentId && shownItems.some((i) => i.id === parentId));
                              return (
                                <tr key={item.id}>
                                  <td
                                    className={`py-0.5 align-top ${
                                      isSubheader ? leafIndentClassWithSub : leafIndentClassNoSub
                                    }`}
                                  >
                                    <div className={`flex items-start gap-1 ${isChildRow ? 'pl-5' : ''}`}>
                                      {kids.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => toggleCollapsedParent(item.id)}
                                          aria-expanded={!isCollapsed}
                                          title={isCollapsed ? 'Show the sub-accounts' : 'Combine the sub-accounts into one line'}
                                          className="no-print shrink-0 w-5 text-slate-500 hover:text-slate-900 cursor-pointer"
                                        >
                                          {isCollapsed ? '▸' : '▾'}
                                        </button>
                                      )}
                                      <div className="min-w-0">
                                        <div><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></div>
                                    {renderNoPrintAggregationDetail(item.id)}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                    {isCollapsed && kids.length > 0 ? formatFSNumber(amountOf(reportCurrent)) : <CorrectableAmount itemId={item.id}>{formatFSNumber(amountOf(reportCurrent))}</CorrectableAmount>}
                                  </td>
                                  {showComparative && (
                                    <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                      {formatFSNumber(amountOf(reportPrior))}
                                    </td>
                                  )}
                                </tr>
                              );
                            });
                          })()}
                          {isSubheader && (
                            <tr>
                              <td className={`pt-1 pb-2 ${leafIndentClassWithSub} font-bold`}>
                                Total {sgName}
                              </td>
                              <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                {formatFSNumber(sumItemsNet(sgItems, reportCurrent))}
                              </td>
                              {showComparative && (
                                <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                  {formatFSNumber(sumItemsNet(sgItems, reportPrior))}
                                </td>
                              )}
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}

                  {!isCondensed && showGroupTotalRow && (
                    <tr>
                      <td className={`pt-1 pb-2.5 ${groupIndentClass} font-bold`}>
                        Total {groupName}
                      </td>
                      <td className="pt-1 pb-2.5 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(sumItemsNet(items, reportCurrent))}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-2.5 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(sumItemsNet(items, reportPrior))}
                        </td>
                      )}
                    </tr>
                  )}
                </React.Fragment>
              );
            };

            const hasAnyTransfers = trItems.some(isItemVisible);
            const hasAnyNonOp = nonOpItems.some(isItemVisible);
            const hasAnyLosses = lossItems.some(isItemVisible);

            return (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr>
                      <th className="py-1.5 pr-4 text-left font-bold uppercase w-3/5 text-sm">
                        Account Title
                      </th>
                      <th className="py-1.5 px-4 text-center font-bold w-1/5 text-sm border-b border-black">
                        {selectedYear}
                      </th>
                      {showComparative && (
                        <th className="py-1.5 px-4 text-center font-bold w-1/5 text-sm border-b border-black">
                          {priorYear}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    <tr id="div-revenue-section">
                      <td colSpan={perfColSpan} className="pt-4 pb-1 font-bold uppercase">
                        Revenue
                      </td>
                    </tr>
                    {revGroups.map(([groupName, items]) => {
                      const visibleGroupItems = items.filter(isItemVisible);
                      if (hideZeroRows && visibleGroupItems.length === 0) return null;
                      return renderPerfGroupWithSubgroups(
                        groupName,
                        items,
                        'pl-6',
                        'pl-12',
                        'pl-12',
                        'pl-18',
                        groupName === 'Miscellaneous Income' || groupName === 'Gains'
                      );
                    })}
                    <tr>
                      <td className="pt-2 pb-3 pl-4 font-bold">Total Revenue</td>
                      <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(sumItemsNet(revItems, reportCurrent))}
                      </td>
                      {showComparative && (
                        <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(sumItemsNet(revItems, reportPrior))}
                        </td>
                      )}
                    </tr>

                    <tr id="div-expenses-section">
                      <td colSpan={perfColSpan} className="pt-3 pb-1 font-bold uppercase">
                        Less: Current Operating Expenses
                      </td>
                    </tr>
                    {expGroups.map(([groupName, items]) => {
                      const visibleGroupItems = items.filter(isItemVisible);
                      if (hideZeroRows && visibleGroupItems.length === 0) return null;
                      return renderPerfGroupWithSubgroups(
                        groupName,
                        items,
                        'pl-6',
                        'pl-12',
                        'pl-12',
                        'pl-18',
                        true
                      );
                    })}
                    <tr>
                      <td className="pt-2 pb-3 pl-4 font-bold">Current Operating Expenses</td>
                      <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(sumItemsNet(expItems, reportCurrent))}
                      </td>
                      {showComparative && (
                        <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(sumItemsNet(expItems, reportPrior))}
                        </td>
                      )}
                    </tr>

                    <tr id="div-surplus-section">
                      <td className="pt-2 pb-3 font-bold">Surplus/(Deficit) from Current Operations</td>
                      <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(
                          sumItemsNet(revItems, reportCurrent) - sumItemsNet(expItems, reportCurrent)
                        )}
                      </td>
                      {showComparative && (
                        <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(
                            sumItemsNet(revItems, reportPrior) - sumItemsNet(expItems, reportPrior)
                          )}
                        </td>
                      )}
                    </tr>

                    {hasAnyTransfers && (
                      <>
                        {trFromItems.some(isItemVisible) && (
                          <>
                            <tr>
                              <td colSpan={perfColSpan} className="pt-2 pb-1 pl-6 font-bold">
                                Financial Assistance/Subsidy from NGAs, LGUs, GOCCs
                              </td>
                            </tr>
                            {!isCondensed &&
                              trFromItems.filter(isItemVisible).map((item) => (
                                <tr key={item.id}>
                                  <td className="py-0.5 pl-12 align-top">
                                    <div><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></div>
                                    {renderNoPrintAggregationDetail(item.id)}
                                  </td>
                                  <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                    <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                                  </td>
                                  {showComparative && (
                                    <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                      {formatFSNumber(reportPrior.values[item.id] || 0)}
                                    </td>
                                  )}
                                </tr>
                              ))}
                            <tr>
                              <td className="pt-1 pb-2 pl-12 font-bold">
                                Total Financial Assistance/Subsidy from NGAs, LGUs, GOCCs
                              </td>
                              <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                {formatFSNumber(sumItemsNet(trFromItems, reportCurrent))}
                              </td>
                              {showComparative && (
                                <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                  {formatFSNumber(sumItemsNet(trFromItems, reportPrior))}
                                </td>
                              )}
                            </tr>
                          </>
                        )}

                        {trToItems.some(isItemVisible) && (
                          <>
                            <tr>
                              <td colSpan={perfColSpan} className="pt-2 pb-1 pl-6 font-bold">
                                Less: Financial Assistance/Subsidy to NGAs, LGUs, GOCCs
                              </td>
                            </tr>
                            {!isCondensed &&
                              trToItems.filter(isItemVisible).map((item) => (
                                <tr key={item.id}>
                                  <td className="py-0.5 pl-12 align-top">
                                    <div><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></div>
                                    {renderNoPrintAggregationDetail(item.id)}
                                  </td>
                                  <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                    <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                                  </td>
                                  {showComparative && (
                                    <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                      {formatFSNumber(reportPrior.values[item.id] || 0)}
                                    </td>
                                  )}
                                </tr>
                              ))}
                            <tr>
                              <td className="pt-1 pb-2 pl-12 font-bold">
                                Total Financial Assistance/Subsidy to NGAs, LGUs, GOCCs
                              </td>
                              <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                {formatFSNumber(sumItemsNet(trToItems, reportCurrent))}
                              </td>
                              {showComparative && (
                                <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                  {formatFSNumber(sumItemsNet(trToItems, reportPrior))}
                                </td>
                              )}
                            </tr>
                          </>
                        )}

                        <tr>
                          <td className="pt-1.5 pb-3 pl-6 font-bold">
                            Net Financial Assistance/Subsidy
                          </td>
                          <td className="pt-1.5 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(getNetTransfers(reportCurrent))}
                          </td>
                          {showComparative && (
                            <td className="pt-1.5 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(getNetTransfers(reportPrior))}
                            </td>
                          )}
                        </tr>
                      </>
                    )}

                    {hasAnyNonOp && (
                      <>
                        <tr>
                          <td className="pt-2 pb-1 pl-6 font-bold">Other Non-Operating Income</td>
                          <td className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                            {isCondensed ? formatFSNumber(sumItemsNet(nonOpItems, reportCurrent)) : ''}
                          </td>
                          {showComparative && (
                            <td className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                              {isCondensed ? formatFSNumber(sumItemsNet(nonOpItems, reportPrior)) : ''}
                            </td>
                          )}
                        </tr>
                        {!isCondensed &&
                          nonOpSubgroups.map(([sgName, sgItems]) => {
                            const visSg = sgItems.filter(isItemVisible);
                            if (hideZeroRows && visSg.length === 0) return null;
                            return (
                              <React.Fragment key={`div-nonop-${sgName}`}>
                                <tr>
                                  <td colSpan={perfColSpan} className="pt-1 pb-0.5 pl-12 font-semibold">
                                    {sgName}
                                  </td>
                                </tr>
                                {visSg.map((item) => (
                                  <tr key={item.id}>
                                    <td className="py-0.5 pl-18 align-top">
                                      <div><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></div>
                                      {renderNoPrintAggregationDetail(item.id)}
                                    </td>
                                    <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                      <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                                    </td>
                                    {showComparative && (
                                      <td className="py-0.5 px-4 text-right tabular-nums align-top">
                                        {formatFSNumber(reportPrior.values[item.id] || 0)}
                                      </td>
                                    )}
                                  </tr>
                                ))}
                                <tr>
                                  <td className="pt-1 pb-2 pl-18 font-bold">Total {sgName}</td>
                                  <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                    {formatFSNumber(sumItemsNet(sgItems, reportCurrent))}
                                  </td>
                                  {showComparative && (
                                    <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                                      {formatFSNumber(sumItemsNet(sgItems, reportPrior))}
                                    </td>
                                  )}
                                </tr>
                              </React.Fragment>
                            );
                          })}
                        <tr>
                          <td className="pt-1 pb-2.5 pl-6 font-bold">Total Non-Operating Income</td>
                          <td className="pt-1 pb-2.5 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(sumItemsNet(nonOpItems, reportCurrent))}
                          </td>
                          {showComparative && (
                            <td className="pt-1 pb-2.5 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(sumItemsNet(nonOpItems, reportPrior))}
                            </td>
                          )}
                        </tr>
                      </>
                    )}

                    {hasAnyLosses && (
                      <>
                        {lossItems.filter(isItemVisible).map((item) => (
                          <tr key={item.id}>
                            <td className="pt-1.5 pb-0.5 pl-6 font-bold align-top">
                              <div><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></div>
                              {renderNoPrintAggregationDetail(item.id)}
                            </td>
                            <td className="pt-1.5 pb-0.5 px-4 text-right font-bold tabular-nums align-top">
                              <CorrectableAmount itemId={item.id}>{reportCurrent.values[item.id]
                                ? formatFSNumber(-Math.abs(reportCurrent.values[item.id]))
                                : '-'}</CorrectableAmount>
                            </td>
                            {showComparative && (
                              <td className="pt-1.5 pb-0.5 px-4 text-right font-bold tabular-nums align-top">
                                {reportPrior.values[item.id]
                                  ? formatFSNumber(-Math.abs(reportPrior.values[item.id]))
                                  : '-'}
                              </td>
                            )}
                          </tr>
                        ))}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">
                            Surplus/(Deficit) after Other Non-Operating Income &amp; Losses
                          </td>
                          <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(
                              sumItemsNet(revItems, reportCurrent) -
                                sumItemsNet(expItems, reportCurrent) +
                                getNetTransfers(reportCurrent) +
                                sumItemsNet(nonOpItems, reportCurrent) -
                                sumLossAbs(reportCurrent)
                            )}
                          </td>
                          {showComparative && (
                            <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(
                                sumItemsNet(revItems, reportPrior) -
                                  sumItemsNet(expItems, reportPrior) +
                                  getNetTransfers(reportPrior) +
                                  sumItemsNet(nonOpItems, reportPrior) -
                                  sumLossAbs(reportPrior)
                              )}
                            </td>
                          )}
                        </tr>
                      </>
                    )}

                    <tr>
                      <td className="pt-3 pb-3 font-bold uppercase">
                        Surplus/(Deficit) for the Period
                      </td>
                      <td className="pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatFSNumber(
                          sumItemsNet(revItems, reportCurrent) -
                            sumItemsNet(expItems, reportCurrent) +
                            getNetTransfers(reportCurrent) +
                            sumItemsNet(nonOpItems, reportCurrent) -
                            sumLossAbs(reportCurrent)
                        )}
                      </td>
                      {showComparative && (
                        <td className="pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                          {formatFSNumber(
                            sumItemsNet(revItems, reportPrior) -
                              sumItemsNet(expItems, reportPrior) +
                              getNetTransfers(reportPrior) +
                              sumItemsNet(nonOpItems, reportPrior) -
                              sumLossAbs(reportPrior)
                          )}
                        </td>
                      )}
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()
          )
        ) : selectedStatement === 'cash_flows' ? (
          (() => {
            const cfColSpan = showComparative ? 3 : 2;
            const condensedCf = isCondensed
              ? buildCondensedCashFlowsStructure(statementLineItems)
              : null;
            const q = searchQuery.toLowerCase().trim();
            const matchesCondensedSearch = (label: string, items: LineItemDefinition[]) => {
              if (!q) return true;
              if (label.toLowerCase().includes(q)) return true;
              return items.some(
                (it) =>
                  it.name.toLowerCase().includes(q) ||
                  it.group.toLowerCase().includes(q) ||
                  (it.subgroup && it.subgroup.toLowerCase().includes(q))
              );
            };
            const renderCondensedCfRows = (
              coreRows: CondensedCashFlowRowSpec[],
              extraRows: CondensedCashFlowRowSpec[],
              forceNonZeroOnlyExtras = false
            ) => (
              <>
                {coreRows.map((row) => {
                  if (!matchesCondensedSearch(row.label, row.items)) return null;
                  const currVal = condensedCf!.sumItemsNet(row.items, reportCurrent);
                  const priorVal = condensedCf!.sumItemsNet(row.items, reportPrior);
                  if (
                    (hideZeroRows || forceNonZeroOnlyExtras) &&
                    Math.abs(currVal) < 0.005 &&
                    (!showComparative || Math.abs(priorVal) < 0.005)
                  ) {
                    return null;
                  }
                  return (
                    <tr key={row.key}>
                      <td className="py-0.5 pl-12">{row.label}</td>
                      <td className="py-0.5 px-4 text-right tabular-nums">
                        {formatFSNumber(currVal)}
                      </td>
                      {showComparative && (
                        <td className="py-0.5 px-4 text-right tabular-nums">
                          {formatFSNumber(priorVal)}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {extraRows.map((row) => {
                  if (!matchesCondensedSearch(row.label, row.items)) return null;
                  const currVal = condensedCf!.sumItemsNet(row.items, reportCurrent);
                  const priorVal = condensedCf!.sumItemsNet(row.items, reportPrior);
                  if (
                    Math.abs(currVal) < 0.005 &&
                    (!showComparative || Math.abs(priorVal) < 0.005)
                  ) {
                    return null;
                  }
                  return (
                    <tr key={row.key}>
                      <td className="py-0.5 pl-12">{row.label}</td>
                      <td className="py-0.5 px-4 text-right tabular-nums">
                        {formatFSNumber(currVal)}
                      </td>
                      {showComparative && (
                        <td className="py-0.5 px-4 text-right tabular-nums">
                          {formatFSNumber(priorVal)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </>
            );

            const renderCashFlowActivity = (
              anchorId: string,
              title: string,
              sectionKey: 'CASH_OPERATING' | 'CASH_INVESTING' | 'CASH_FINANCING',
              netLabel: string,
              getNet: (s: CashFlowsSummary) => number,
              getInflowTotal: (s: CashFlowsSummary) => number,
              getOutflowTotal: (s: CashFlowsSummary) => number
            ) => {
              const sectionItems = statementLineItems.filter((i) => i.section === sectionKey);
              const inflowItems = sectionItems.filter((i) => i.subgroup !== 'Cash Outflows');
              const outflowItems = sectionItems.filter((i) => i.subgroup === 'Cash Outflows');

              const groupItems = (items: LineItemDefinition[]) => {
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

              return (
                <React.Fragment key={sectionKey}>
                  <tr id={anchorId}>
                    <td colSpan={cfColSpan} className="pt-4 pb-1 font-bold">
                      {title}
                    </td>
                  </tr>
                  <tr data-cf-sub="">
                    <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                      Cash Inflows
                    </td>
                  </tr>
                  {groupItems(inflowItems).map(([grp, grpItems]) => {
                    const vis = grpItems.filter(isItemVisible);
                    if (hideZeroRows && vis.length === 0) return null;
                    if (grp === 'Financing Cash Inflows') {
                      return (
                        <React.Fragment key={`div-${sectionKey}-in-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12"><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></td>
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                              </td>
                              {showComparative && (
                                <td className="py-0.5 px-4 text-right tabular-nums">
                                  {formatFSNumber(reportPrior.values[item.id] || 0)}
                                </td>
                              )}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    if (isDirectLeafGroup(grp, grpItems)) {
                      return (
                        <React.Fragment key={`div-${sectionKey}-in-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12"><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></td>
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                              </td>
                              {showComparative && (
                                <td className="py-0.5 px-4 text-right tabular-nums">
                                  {formatFSNumber(reportPrior.values[item.id] || 0)}
                                </td>
                              )}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    return (
                      <React.Fragment key={`div-${sectionKey}-in-${grp}`}>
                        <tr data-cf-gap="">
                          <td className="pt-1.5 pb-0.5 pl-12">{grp}</td>
                          <td className="pt-1.5 pb-0.5 px-4"></td>
                          {showComparative && <td className="pt-1.5 pb-0.5 px-4"></td>}
                        </tr>
                        {vis.map((item) => (
                          <tr key={item.id}>
                            <td className="py-0.5 pl-20"><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></td>
                            <td className="py-0.5 px-4 text-right tabular-nums">
                              <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                            </td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                {formatFSNumber(reportPrior.values[item.id] || 0)}
                              </td>
                            )}
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                  <tr>
                    <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                    <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                      {formatFSNumber(getInflowTotal(cashFlowsSummaryCurrent))}
                    </td>
                    {showComparative && (
                      <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(getInflowTotal(cashFlowsSummaryPrior))}
                      </td>
                    )}
                  </tr>

                  <tr data-cf-sub="">
                    <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                      Cash Outflows
                    </td>
                  </tr>
                  {groupItems(outflowItems).map(([grp, grpItems]) => {
                    const vis = grpItems.filter(isItemVisible);
                    if (hideZeroRows && vis.length === 0) return null;
                    if (grp === 'Financing Cash Outflows') {
                      return (
                        <React.Fragment key={`div-${sectionKey}-out-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12"><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></td>
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                              </td>
                              {showComparative && (
                                <td className="py-0.5 px-4 text-right tabular-nums">
                                  {formatFSNumber(reportPrior.values[item.id] || 0)}
                                </td>
                              )}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    if (isDirectLeafGroup(grp, grpItems)) {
                      return (
                        <React.Fragment key={`div-${sectionKey}-out-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12"><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></td>
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                              </td>
                              {showComparative && (
                                <td className="py-0.5 px-4 text-right tabular-nums">
                                  {formatFSNumber(reportPrior.values[item.id] || 0)}
                                </td>
                              )}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    return (
                      <React.Fragment key={`div-${sectionKey}-out-${grp}`}>
                        <tr data-cf-gap="">
                          <td className="pt-1.5 pb-0.5 pl-12">{grp}</td>
                          <td className="pt-1.5 pb-0.5 px-4"></td>
                          {showComparative && <td className="pt-1.5 pb-0.5 px-4"></td>}
                        </tr>
                        {vis.map((item) => (
                          <tr key={item.id}>
                            <td className="py-0.5 pl-20"><span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} /></td>
                            <td className="py-0.5 px-4 text-right tabular-nums">
                              <CorrectableAmount itemId={item.id}>{formatFSNumber(reportCurrent.values[item.id] || 0)}</CorrectableAmount>
                            </td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                {formatFSNumber(reportPrior.values[item.id] || 0)}
                              </td>
                            )}
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                  <tr>
                    <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                    <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                      {formatFSNumber(getOutflowTotal(cashFlowsSummaryCurrent))}
                    </td>
                    {showComparative && (
                      <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(getOutflowTotal(cashFlowsSummaryPrior))}
                      </td>
                    )}
                  </tr>

                  <tr>
                    <td className="pt-2 pb-3 pl-4 font-bold">{netLabel}</td>
                    <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                      {formatFSNumber(getNet(cashFlowsSummaryCurrent))}
                    </td>
                    {showComparative && (
                      <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(getNet(cashFlowsSummaryPrior))}
                      </td>
                    )}
                  </tr>
                </React.Fragment>
              );
            };

            const hasAnyFx =
              Math.abs(cashFlowsSummaryCurrent.fxEffects) >= 0.005 ||
              (showComparative && Math.abs(cashFlowsSummaryPrior.fxEffects) >= 0.005);

            return (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12pt] border-collapse">
                  <thead>
                    <tr>
                      <th className="py-1.5 pr-4 text-left font-bold w-3/5">
                        {isCondensed ? '' : <span className="uppercase text-sm">Cash Flow Activity</span>}
                      </th>
                      <th className="py-1.5 px-4 text-center font-bold w-1/5 border-b border-black">
                        {selectedYear}
                      </th>
                      {showComparative && (
                        <th className="py-1.5 px-4 text-center font-bold w-1/5 border-b border-black">
                          {priorYear}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {isCondensed && condensedCf ? (
                      <>
                        {/* Operating Activities (Annex CC) */}
                        <tr id="div-cf-operating">
                          <td colSpan={cfColSpan} className="pt-4 pb-1 font-bold">
                            Cash Flows From Operating Activities
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Inflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.operatingInflowRows,
                          condensedCf.extraOperatingInflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                          <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.operatingInflows)}
                          </td>
                          {showComparative && (
                            <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.operatingInflows)}
                            </td>
                          )}
                        </tr>
                        <tr>
                          <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Outflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.operatingOutflowRows,
                          condensedCf.extraOperatingOutflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                          <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.operatingOutflows)}
                          </td>
                          {showComparative && (
                            <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.operatingOutflows)}
                            </td>
                          )}
                        </tr>
                        <tr>
                          <td className="pt-2 pb-3 font-bold">
                            Net Cash Provided by (Used in) Operating Activities
                          </td>
                          <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.netOperating)}
                          </td>
                          {showComparative && (
                            <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.netOperating)}
                            </td>
                          )}
                        </tr>

                        {/* Investing Activities (Annex CC) */}
                        <tr id="div-cf-investing">
                          <td colSpan={cfColSpan} className="pt-4 pb-1 font-bold">
                            Cash Flows from Investing Activities
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Inflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.investingInflowRows,
                          condensedCf.extraInvestingInflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                          <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.investingInflows)}
                          </td>
                          {showComparative && (
                            <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.investingInflows)}
                            </td>
                          )}
                        </tr>
                        <tr>
                          <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Outflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.investingOutflowRows,
                          condensedCf.extraInvestingOutflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                          <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.investingOutflows)}
                          </td>
                          {showComparative && (
                            <td className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.investingOutflows)}
                            </td>
                          )}
                        </tr>
                        <tr>
                          <td className="pt-2 pb-3 font-bold">
                            Net Cash Provided by (Used in) Investing Activities
                          </td>
                          <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.netInvesting)}
                          </td>
                          {showComparative && (
                            <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.netInvesting)}
                            </td>
                          )}
                        </tr>

                        {/* Financing Activities (Annex CC) */}
                        <tr id="div-cf-financing">
                          <td colSpan={cfColSpan} className="pt-4 pb-1 font-bold">
                            Cash Flows from Financing Activities
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Inflows
                          </td>
                        </tr>
                        {renderCondensedCfRows([], condensedCf.financingInflowRows, true)}
                        <tr>
                          <td className="pt-1 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                          <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.financingInflows)}
                          </td>
                          {showComparative && (
                            <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.financingInflows)}
                            </td>
                          )}
                        </tr>
                        <tr>
                          <td colSpan={cfColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Outflows
                          </td>
                        </tr>
                        {renderCondensedCfRows([], condensedCf.financingOutflowRows, true)}
                        <tr>
                          <td className="pt-1 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                          <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.financingOutflows)}
                          </td>
                          {showComparative && (
                            <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.financingOutflows)}
                            </td>
                          )}
                        </tr>
                        <tr>
                          <td className="pt-2 pb-3 font-bold">
                            Cash Provided by (Used in) Financing Activities
                          </td>
                          <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                            {formatFSNumber(cashFlowsSummaryCurrent.netFinancing)}
                          </td>
                          {showComparative && (
                            <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                              {formatFSNumber(cashFlowsSummaryPrior.netFinancing)}
                            </td>
                          )}
                        </tr>
                      </>
                    ) : (
                      <>
                        {renderCashFlowActivity(
                          'div-cf-operating',
                          'Cash Flows from Operating Activities',
                          'CASH_OPERATING',
                          'Net Cash Provided by (Used in) Operating Activities',
                          (s) => s.netOperating,
                          (s) => s.operatingInflows,
                          (s) => s.operatingOutflows
                        )}
                        {renderCashFlowActivity(
                          'div-cf-investing',
                          'Cash Flows from Investing Activities',
                          'CASH_INVESTING',
                          'Net Cash Provided by (Used in) Investing Activities',
                          (s) => s.netInvesting,
                          (s) => s.investingInflows,
                          (s) => s.investingOutflows
                        )}
                        {renderCashFlowActivity(
                          'div-cf-financing',
                          'Cash Flows from Financing Activities',
                          'CASH_FINANCING',
                          'Net Cash Provided by (Used in) Financing Activities',
                          (s) => s.netFinancing,
                          (s) => s.financingInflows,
                          (s) => s.financingOutflows
                        )}
                      </>
                    )}

                    <tr id="div-cf-reconciliation">
                      <td className="pt-4 pb-1 font-bold">
                        {isCondensed
                          ? 'Increase(Decrease) in Cash and Cash Equivalents'
                          : 'Increase/(Decrease) in Cash and Cash Equivalents'}
                      </td>
                      <td className="pt-4 pb-1 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(cashFlowsSummaryCurrent.netIncreaseDecrease)}
                      </td>
                      {showComparative && (
                        <td className="pt-4 pb-1 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(cashFlowsSummaryPrior.netIncreaseDecrease)}
                        </td>
                      )}
                    </tr>
                    {(hasAnyFx || !hideZeroRows) && (
                      <tr>
                        <td className="py-1 pl-6">
                          Effects of Exchange Rate Changes on Cash and Cash Equivalents
                        </td>
                        <td className="py-1 px-4 text-right tabular-nums">
                          {formatFSNumber(cashFlowsSummaryCurrent.fxEffects)}
                        </td>
                        {showComparative && (
                          <td className="py-1 px-4 text-right tabular-nums">
                            {formatFSNumber(cashFlowsSummaryPrior.fxEffects)}
                          </td>
                        )}
                      </tr>
                    )}
                    <tr>
                      <td className="py-1 font-bold">Cash and Cash Equivalents, January 1</td>
                      {[
                        {
                          key: 'current',
                          value: cashFlowsSummaryCurrent.january1Cash,
                          isEditable2024: selectedYear === '2024' && Boolean(onSaveAmount),
                        },
                        ...(showComparative
                          ? [
                              {
                                key: 'prior',
                                value: cashFlowsSummaryPrior.january1Cash,
                                isEditable2024: priorYear === '2024' && Boolean(onSaveAmount),
                              },
                            ]
                          : []),
                      ].map((col) => (
                        <td key={col.key} className="py-1 px-4 text-right font-bold tabular-nums">
                          {col.isEditable2024 && isEditingJan1_2024 ? (
                            <>
                              <span className="hidden print:inline">
                                {formatFSNumber(col.value)}
                              </span>
                              <div className="inline-flex items-center justify-end gap-1 no-print font-sans">
                                <input
                                  type="text"
                                  value={jan1_2024Input}
                                  onChange={(e) => setJan1_2024Input(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      onSaveAmount?.(
                                        '2024',
                                        selectedDivisionId,
                                        'cf-sum-beg-cash',
                                        parseNumberInput(jan1_2024Input)
                                      );
                                      setIsEditingJan1_2024(false);
                                    } else if (e.key === 'Escape') {
                                      setIsEditingJan1_2024(false);
                                    }
                                  }}
                                  placeholder="0.00"
                                  autoFocus
                                  className="w-32 px-2 py-0.5 text-right text-sm font-mono font-bold bg-white text-black border border-sky-500 rounded focus:outline-none focus:ring-2 focus:ring-sky-400"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveAmount?.(
                                      '2024',
                                      selectedDivisionId,
                                      'cf-sum-beg-cash',
                                      parseNumberInput(jan1_2024Input)
                                    );
                                    setIsEditingJan1_2024(false);
                                  }}
                                  title="Save FY 2024 Beginning Cash"
                                  className="p-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIsEditingJan1_2024(false)}
                                  title="Cancel"
                                  className="p-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span>{formatFSNumber(col.value)}</span>
                              {col.isEditable2024 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setJan1_2024Input(col.value !== 0 ? String(col.value) : '');
                                    setIsEditingJan1_2024(true);
                                  }}
                                  title={
                                    col.value === 0
                                      ? 'Encode FY 2024 Beginning Cash (Jan 1)'
                                      : 'Edit FY 2024 Beginning Cash (Jan 1)'
                                  }
                                  className="no-print font-sans inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-bold rounded border border-sky-400/70 bg-sky-50 hover:bg-sky-100 text-sky-800 cursor-pointer transition-colors"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                  <span>{col.value === 0 ? 'Encode' : 'Edit'}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="pt-1.5 pb-3 font-bold uppercase">
                        Cash and Cash Equivalents, December 31
                      </td>
                      <td className="pt-1.5 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatFSNumber(cashFlowsSummaryCurrent.december31Cash)}
                      </td>
                      {showComparative && (
                        <td className="pt-1.5 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                          {formatFSNumber(cashFlowsSummaryPrior.december31Cash)}
                        </td>
                      )}
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()
        ) : selectedStatement === 'net_assets' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr>
                  <th className="py-1.5 pr-4 text-left font-bold uppercase w-3/5 text-sm">
                    Particulars
                  </th>
                  <th className="py-1.5 px-4 text-center font-bold w-1/5 text-sm border-b border-black">
                    {selectedYear}
                  </th>
                  {showComparative && (
                    <th className="py-1.5 px-4 text-center font-bold w-1/5 text-sm border-b border-black">
                      {priorYear}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                <tr id="div-na-beginning">
                  <td className="pt-4 pb-1 font-bold">
                    Balance at January 1
                    {onSaveBatchAmounts && (
                      <button
                        type="button"
                        onClick={() => setEditingNaBalance(true)}
                        className="no-print print:hidden ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-sans text-xs font-bold text-blue-700 hover:bg-blue-50 align-middle cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    )}
                  </td>
                  <td className="pt-4 pb-1 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(netAssetsSummaryCurrent.january1Balance)}
                  </td>
                  {showComparative && (
                    <td className="pt-4 pb-1 px-4 text-right font-bold tabular-nums">
                      {formatFSNumber(netAssetsSummaryPrior.january1Balance)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td colSpan={showComparative ? 3 : 2} className="pt-2 pb-1 pl-6 font-bold">
                    Add/(Deduct):
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Changes in Accounting Policy</td>
                  <td className="py-0.5 px-4 text-right tabular-nums">
                    {formatFSNumber(netAssetsSummaryCurrent.changesInAccountingPolicy)}
                  </td>
                  {showComparative && (
                    <td className="py-0.5 px-4 text-right tabular-nums">
                      {formatFSNumber(netAssetsSummaryPrior.changesInAccountingPolicy)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Prior period errors</td>
                  <td className="py-0.5 px-4 text-right tabular-nums">
                    {formatFSNumber(netAssetsSummaryCurrent.priorPeriodErrors)}
                  </td>
                  {showComparative && (
                    <td className="py-0.5 px-4 text-right tabular-nums">
                      {formatFSNumber(netAssetsSummaryPrior.priorPeriodErrors)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Other Adjustments</td>
                  <td className="py-0.5 px-4 text-right tabular-nums">
                    {formatFSNumber(netAssetsSummaryCurrent.otherAdjustments)}
                  </td>
                  {showComparative && (
                    <td className="py-0.5 px-4 text-right tabular-nums">
                      {formatFSNumber(netAssetsSummaryPrior.otherAdjustments)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="pt-2 pb-3 font-bold">Restated Balance</td>
                  <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                    {formatFSNumber(netAssetsSummaryCurrent.restatedBalance)}
                  </td>
                  {showComparative && (
                    <td className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                      {formatFSNumber(netAssetsSummaryPrior.restatedBalance)}
                    </td>
                  )}
                </tr>

                <tr id="div-na-changes">
                  <td colSpan={showComparative ? 3 : 2} className="pt-2 pb-0.5 font-bold">
                    Add/(Deduct):
                  </td>
                </tr>
                <tr>
                  <td colSpan={showComparative ? 3 : 2} className="pt-0.5 pb-1 font-bold">
                    Changes in Net Assets/Equity for the Calendar Year
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Surplus/(Deficit) for the Period</td>
                  <td className="py-0.5 px-4 text-right tabular-nums">
                    {formatFSNumber(netAssetsSummaryCurrent.surplusDeficitForPeriod)}
                  </td>
                  {showComparative && (
                    <td className="py-0.5 px-4 text-right tabular-nums">
                      {formatFSNumber(netAssetsSummaryPrior.surplusDeficitForPeriod)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">
                    Adjustment of net revenue recognized directly in net assets/equity
                  </td>
                  <td className="py-0.5 px-4 text-right tabular-nums">
                    {formatFSNumber(netAssetsSummaryCurrent.netRevenueAdjustment)}
                  </td>
                  {showComparative && (
                    <td className="py-0.5 px-4 text-right tabular-nums">
                      {formatFSNumber(netAssetsSummaryPrior.netRevenueAdjustment)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Others</td>
                  <td className="py-0.5 px-4 text-right tabular-nums">
                    {formatFSNumber(netAssetsSummaryCurrent.others)}
                  </td>
                  {showComparative && (
                    <td className="py-0.5 px-4 text-right tabular-nums">
                      {formatFSNumber(netAssetsSummaryPrior.others)}
                    </td>
                  )}
                </tr>

                <tr id="div-na-ending">
                  <td className="pt-3 pb-3 font-bold uppercase">Balance at December 31</td>
                  <td className="pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                    {formatFSNumber(netAssetsSummaryCurrent.december31Balance)}
                  </td>
                  {showComparative && (
                    <td className="pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                      {formatFSNumber(netAssetsSummaryPrior.december31Balance)}
                    </td>
                  )}
                </tr>
              </tbody>
            </table>
          </div>
        ) : selectedStatement === 'budget_comparison' ? (
          (() => {
            const q = searchQuery.toLowerCase().trim();
            const receiptRows = q
              ? budgetComparisonSummary.receipts.filter((r) => r.name.toLowerCase().includes(q))
              : budgetComparisonSummary.receipts;
            const paymentRows = q
              ? budgetComparisonSummary.payments.filter((r) => r.name.toLowerCase().includes(q))
              : budgetComparisonSummary.payments;

            return (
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
                    <tr id="div-bc-receipts">
                      <td className="pt-2 pb-0.5 pr-2 font-bold uppercase">RECEIPTS</td>
                      <td className="pt-2 pb-0.5 px-2 text-center font-bold w-14">Notes</td>
                      <td colSpan={4} />
                    </tr>
                    {receiptRows.map((row) => (
                      <tr key={row.id}>
                        <td className="py-0.5 pl-6 pr-2">{row.name}</td>
                        <td className="py-0.5 px-1.5 text-center">
                          <input
                            type="text"
                            value={budgetComparisonNotes[row.id] ?? ''}
                            onChange={(e) =>
                              handleBudgetComparisonNoteChange(row.id, e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            placeholder="✎"
                            title="Click to type a note, for example 6 or 6a"
                            aria-label={`Note for ${row.name}`}
                            className="w-14 text-center text-[11pt] text-black fs-note-box"
                          />
                        </td>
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
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalReceipts.original)}
                      </td>
                      <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalReceipts.final)}
                      </td>
                      <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalReceipts.actual)}
                      </td>
                      <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalReceipts.difference)}
                      </td>
                    </tr>

                    <tr>
                      <td colSpan={6} className="h-4" />
                    </tr>

                    <tr id="div-bc-payments">
                      <td className="pt-2 pb-0.5 pr-2 font-bold uppercase">PAYMENTS</td>
                      <td colSpan={5} />
                    </tr>
                    {paymentRows.map((row) => (
                      <tr key={row.id}>
                        <td className="py-0.5 pl-6 pr-2">{row.name}</td>
                        <td className="py-0.5 px-1.5 text-center">
                          <input
                            type="text"
                            value={budgetComparisonNotes[row.id] ?? ''}
                            onChange={(e) =>
                              handleBudgetComparisonNoteChange(row.id, e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            placeholder="✎"
                            title="Click to type a note, for example 6 or 6a"
                            aria-label={`Note for ${row.name}`}
                            className="w-14 text-center text-[11pt] text-black fs-note-box"
                          />
                        </td>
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
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalPayments.original)}
                      </td>
                      <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalPayments.final)}
                      </td>
                      <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalPayments.actual)}
                      </td>
                      <td className="py-1 px-3 text-right font-bold tabular-nums border-t border-b border-black">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.totalPayments.difference)}
                      </td>
                    </tr>

                    <tr>
                      <td colSpan={6} className="h-4" />
                    </tr>

                    <tr id="div-bc-net">
                      <td className="py-1.5 pr-2 font-bold uppercase border-t border-black border-b-4 border-double">
                        NET RECEIPTS/PAYMENT
                      </td>
                      <td className="py-1.5 px-2 border-t border-black border-b-4 border-double" />
                      <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.netReceiptsPayments.original)}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.netReceiptsPayments.final)}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.netReceiptsPayments.actual)}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatBudgetComparisonNumber(budgetComparisonSummary.netReceiptsPayments.difference)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()
        ) : isCondensed ? (
          <div className="overflow-x-auto">
            {(() => {
              return (
                <table className="w-full text-left text-[12pt] border-collapse">
                  <thead>
                    <tr>
                      <th className="py-1.5 pr-4 w-1/2"></th>
                      <th className="py-1.5 px-3 text-center font-bold w-16">Note</th>
                      <th className="py-1.5 px-4 text-center font-bold border-b border-black">
                        {selectedYear}
                      </th>
                      {showComparative && (
                        <th className="py-1.5 px-4 text-center font-bold border-b border-black">
                          {priorYear}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={showComparative ? 4 : 3} className="pt-3 pb-1 font-bold uppercase">
                        ASSETS
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={showComparative ? 4 : 3} className="pb-1 font-bold">
                        Current Assets
                      </td>
                    </tr>
                    {sectionsHierarchy["Current Assets"] &&
                      Object.entries(sectionsHierarchy["Current Assets"]).map(([groupName, subgroups]) => {
                        if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                        const grpCurr = sumSubgroupsNet(subgroups, reportCurrent);
                        const grpPrior = sumSubgroupsNet(subgroups, reportPrior);
                        return (
                          <tr key={groupName}>
                            <td className="py-0.5 pl-8">{groupName}</td>
                            <td className="py-0.5 px-1 text-center font-bold">
                              <input
                                type="text"
                                value={condensedNotes[groupName] ?? ""}
                                onChange={(e) => handleNoteChange(groupName, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="✎"
                                title="Click to type a note, for example 6 or 6a"
                                className="fs-note-input text-center font-bold text-black fs-note-box"
                                aria-label={`Note for ${groupName}`}
                              />
                            </td>
                            <td className="py-0.5 px-4 text-right tabular-nums">{formatFSNumber(grpCurr)}</td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">{formatFSNumber(grpPrior)}</td>
                            )}
                          </tr>
                        );
                      })}
                    <tr>
                      <td className="pt-1 pb-3 pl-8 font-bold">Total Current Assets</td>
                      <td></td>
                      <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(reportCurrent.totalCurrentAssets)}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(reportPrior.totalCurrentAssets)}
                        </td>
                      )}
                    </tr>

                    <tr>
                      <td colSpan={showComparative ? 4 : 3} className="pt-2 pb-1 font-bold">
                        Non-Current Assets
                      </td>
                    </tr>
                    {sectionsHierarchy["Non-Current Assets"] &&
                      Object.entries(sectionsHierarchy["Non-Current Assets"]).map(([groupName, subgroups]) => {
                        if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                        const grpCurr = sumSubgroupsNet(subgroups, reportCurrent);
                        const grpPrior = sumSubgroupsNet(subgroups, reportPrior);
                        const showAggregatedNotice =
                          groupName === 'Property, Plant and Equipment' && hasAggregatedDep;
                        return (
                          <tr key={groupName}>
                            <td className="py-0.5 pl-8">
                              <div>{groupName}</div>
                              {showAggregatedNotice && (
                                <div className="text-[10pt] text-red-700 font-bold italic">
                                  Notice: Includes Aggregated Accumulated Depreciation (excluded from Consolidated FS)
                                </div>
                              )}
                            </td>
                            <td className="py-0.5 px-1 text-center font-bold align-top">
                              <input
                                type="text"
                                value={condensedNotes[groupName] ?? ""}
                                onChange={(e) => handleNoteChange(groupName, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="✎"
                                title="Click to type a note, for example 6 or 6a"
                                className="fs-note-input text-center font-bold text-black fs-note-box"
                                aria-label={`Note for ${groupName}`}
                              />
                            </td>
                            <td className="py-0.5 px-4 text-right tabular-nums align-top">{formatFSNumber(grpCurr)}</td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums align-top">{formatFSNumber(grpPrior)}</td>
                            )}
                          </tr>
                        );
                      })}
                    <tr>
                      <td className="pt-1 pb-1 pl-8 font-bold">Total Non-Current Assets</td>
                      <td></td>
                      <td className="pt-1 pb-1 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(reportCurrent.totalNonCurrentAssets)}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-1 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(reportPrior.totalNonCurrentAssets)}
                        </td>
                      )}
                    </tr>
                    <tr>
                      <td className="pt-1 pb-4 font-bold uppercase">TOTAL ASSETS</td>
                      <td></td>
                      <td className="pt-1 pb-4 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatFSNumber(reportCurrent.totalAssets)}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-4 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                          {formatFSNumber(reportPrior.totalAssets)}
                        </td>
                      )}
                    </tr>

                    <tr>
                      <td colSpan={showComparative ? 4 : 3} className="pt-2 pb-1 font-bold uppercase">
                        LIABILITIES
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={showComparative ? 4 : 3} className="pb-1 font-bold">
                        Current Liabilities
                      </td>
                    </tr>
                    {sectionsHierarchy["Current Liabilities"] &&
                      Object.entries(sectionsHierarchy["Current Liabilities"]).map(([groupName, subgroups]) => {
                        if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                        const grpCurr = sumSubgroupsNet(subgroups, reportCurrent);
                        const grpPrior = sumSubgroupsNet(subgroups, reportPrior);
                        return (
                          <tr key={groupName}>
                            <td className="py-0.5 pl-8">{groupName}</td>
                            <td className="py-0.5 px-1 text-center font-bold">
                              <input
                                type="text"
                                value={condensedNotes[groupName] ?? ""}
                                onChange={(e) => handleNoteChange(groupName, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                placeholder="✎"
                                title="Click to type a note, for example 6 or 6a"
                                className="fs-note-input text-center font-bold text-black fs-note-box"
                                aria-label={`Note for ${groupName}`}
                              />
                            </td>
                            <td className="py-0.5 px-4 text-right tabular-nums">{formatFSNumber(grpCurr)}</td>
                            {showComparative && (
                              <td className="py-0.5 px-4 text-right tabular-nums">{formatFSNumber(grpPrior)}</td>
                            )}
                          </tr>
                        );
                      })}
                    <tr>
                      <td className="pt-1 pb-3 pl-8 font-bold">Total Current Liabilities</td>
                      <td></td>
                      <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                        {formatFSNumber(reportCurrent.totalCurrentLiabilities)}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                          {formatFSNumber(reportPrior.totalCurrentLiabilities)}
                        </td>
                      )}
                    </tr>
                    <tr>
                      <td className="pt-1 pb-3 font-bold uppercase">TOTAL LIABILITIES</td>
                      <td></td>
                      <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                        {formatFSNumber(reportCurrent.totalLiabilities)}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black">
                          {formatFSNumber(reportPrior.totalLiabilities)}
                        </td>
                      )}
                    </tr>
                    <tr>
                      <td className="pt-1 pb-4 font-bold">Total Assets less Total Liabilities</td>
                      <td></td>
                      <td className="pt-1 pb-4 px-4 text-right font-bold tabular-nums border-b-4 border-double border-black">
                        {formatFSNumber(reportCurrent.netAssetsEquity)}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-4 px-4 text-right font-bold tabular-nums border-b-4 border-double border-black">
                          {formatFSNumber(reportPrior.netAssetsEquity)}
                        </td>
                      )}
                    </tr>

                    <tr>
                      <td colSpan={showComparative ? 4 : 3} className="pt-2 pb-1 font-bold uppercase">
                        NET ASSETS/EQUITY
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5">Accumulated Surplus/(Deficit)</td>
                      <td className="py-0.5 px-1 text-center font-bold">
                        <input
                          type="text"
                          value={condensedNotes['Accumulated Surplus/(Deficit)'] ?? ''}
                          onChange={(e) => handleNoteChange('Accumulated Surplus/(Deficit)', e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          placeholder="✎"
                          title="Click to type a note, for example 6 or 6a"
                          className="fs-note-input text-center font-bold text-black fs-note-box"
                          aria-label="Note for Accumulated Surplus/(Deficit)"
                        />
                      </td>
                      <td className="py-0.5 px-4 text-right tabular-nums">
                        {formatFSNumber(reportCurrent.netAssetsEquity)}
                      </td>
                      {showComparative && (
                        <td className="py-0.5 px-4 text-right tabular-nums">
                          {formatFSNumber(reportPrior.netAssetsEquity)}
                        </td>
                      )}
                    </tr>
                    <tr>
                      <td className="pt-1 pb-2 font-bold">Total Net Assets/Equity</td>
                      <td></td>
                      <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                        {formatFSNumber(reportCurrent.netAssetsEquity)}
                      </td>
                      {showComparative && (
                        <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double">
                          {formatFSNumber(reportPrior.netAssetsEquity)}
                        </td>
                      )}
                    </tr>
                  </tbody>
                </table>
              );
            })()}
          </div>
        ) : (

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr>
                <th className="py-1.5 pr-4 text-left font-normal uppercase w-3/5 text-sm">
                  {IS_FUNDS_APP ? 'ASSETS' : ''}
                </th>
                <th className={`py-1.5 px-4 text-center font-bold w-1/5 text-sm border-b border-black${IS_FUNDS_APP ? ' dark:border-slate-400' : ''}`}>
                  {selectedYear}
                </th>
                {showComparative && (
                  <th className={`py-1.5 px-4 text-center font-bold w-1/5 text-sm border-b border-black${IS_FUNDS_APP ? ' dark:border-slate-400' : ''}`}>
                    {priorYear}
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {!IS_FUNDS_APP && (
                <tr>
                  <td colSpan={showComparative ? 3 : 2} className="pt-2 pb-1 font-bold uppercase">
                    ASSETS
                  </td>
                </tr>
              )}
              {/* 1. CURRENT ASSETS */}
              <tr id="assets-section">
                <td colSpan={showComparative ? 3 : 2} className="pt-4 pb-2 font-bold">
                  Current Assets
                </td>
              </tr>

              {sectionsHierarchy['Current Assets'] &&
                Object.entries(sectionsHierarchy['Current Assets']).map(([groupName, subgroups]) => {
                  if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                  const grpCurr = sumSubgroupsNet(subgroups, reportCurrent);
                  const grpPrior = sumSubgroupsNet(subgroups, reportPrior);
                  return (
                    <React.Fragment key={groupName}>
                      <tr>
                        <td className="pt-3 pb-1 pl-10 font-bold">
                          {groupName}
                        </td>
                        <td className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                          {formatFSNumber(grpCurr)}
                        </td>
                        {showComparative && (
                          <td className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                            {formatFSNumber(grpPrior)}
                          </td>
                        )}
                      </tr>

                      {Object.entries(subgroups).map(([subgroupName, items]) => {
                        if (hideZeroRows && !isSubgroupVisible(items)) return null;
                        const showSubgroupHeader = subgroupName !== 'General' && subgroupName !== groupName;
                        const subCurr = sumItemsNet(items, reportCurrent);
                        const subPrior = sumItemsNet(items, reportPrior);
                        return (
                          <React.Fragment key={subgroupName}>
                            {showSubgroupHeader && (
                              <tr>
                                <td className="pt-2 pb-0.5 pl-20 font-normal">
                                  {subgroupName}
                                </td>
                                <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                  {formatFSNumber(subCurr)}
                                </td>
                                {showComparative && (
                                  <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                    {formatFSNumber(subPrior)}
                                  </td>
                                )}
                              </tr>
                            )}

                            {renderItemsWithNetValue(items, showSubgroupHeader ? 'pl-32' : 'pl-20', true)}
                          </React.Fragment>
                        );
                      })}
                    </React.Fragment>
                  );
                })}

              {/* Total Current Assets */}
              <tr>
                <td className="pt-3 pb-2 pl-10 font-bold">
                  Total Current Assets
                </td>
                <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.totalCurrentAssets)}
                </td>
                {showComparative && (
                  <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.totalCurrentAssets)}
                  </td>
                )}
              </tr>

              {/* 2. NON-CURRENT ASSETS */}
              <tr>
                <td colSpan={showComparative ? 3 : 2} className="pt-4 pb-2 font-bold">
                  Non-Current Assets
                </td>
              </tr>

              {sectionsHierarchy['Non-Current Assets'] &&
                Object.entries(sectionsHierarchy['Non-Current Assets']).map(([groupName, subgroups]) => {
                  if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                  const grpCurr = sumSubgroupsNet(subgroups, reportCurrent);
                  const grpPrior = sumSubgroupsNet(subgroups, reportPrior);
                  return (
                    <React.Fragment key={groupName}>
                      <tr>
                        <td className="pt-3 pb-1 pl-10 font-bold">
                          {groupName}
                        </td>
                        <td className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                          {formatFSNumber(grpCurr)}
                        </td>
                        {showComparative && (
                          <td className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                            {formatFSNumber(grpPrior)}
                          </td>
                        )}
                      </tr>

                      {Object.entries(subgroups).map(([subgroupName, items]) => {
                        if (hideZeroRows && !isSubgroupVisible(items)) return null;
                        const showSubgroupHeader = subgroupName !== 'General' && subgroupName !== groupName;
                        const subCurr = sumItemsNet(items, reportCurrent);
                        const subPrior = sumItemsNet(items, reportPrior);
                        return (
                          <React.Fragment key={subgroupName}>
                            {showSubgroupHeader && (
                              <tr>
                                <td className="pt-2 pb-0.5 pl-20 font-normal">
                                  {subgroupName}
                                </td>
                                <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                  {formatFSNumber(subCurr)}
                                </td>
                                {showComparative && (
                                  <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                    {formatFSNumber(subPrior)}
                                  </td>
                                )}
                              </tr>
                            )}

                            {renderItemsWithNetValue(items, showSubgroupHeader ? 'pl-32' : 'pl-20', true)}
                          </React.Fragment>
                        );
                      })}

                      {groupName === 'Property, Plant and Equipment' && hasAggregatedDep && (
                        <tr>
                          <td className="pt-1 pb-2 pl-20 font-bold">
                            Property, Plant and Equipment (Net)
                          </td>
                          <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                            {formatFSNumber(grpCurr)}
                          </td>
                          {showComparative && (
                            <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black">
                              {formatFSNumber(grpPrior)}
                            </td>
                          )}
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}

              {/* Total Non-Current Assets */}
              <tr>
                <td className="pt-3 pb-2 pl-10 font-bold">
                  Total Non-Current Assets
                </td>
                <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.totalNonCurrentAssets)}
                </td>
                {showComparative && (
                  <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.totalNonCurrentAssets)}
                  </td>
                )}
              </tr>

              {/* TOTAL ASSETS */}
              <tr>
                <td className="pt-4 pb-3 font-bold uppercase">
                  TOTAL ASSETS
                </td>
                <td className="pt-4 pb-3 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.totalAssets)}
                </td>
                {showComparative && (
                  <td className="pt-4 pb-3 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.totalAssets)}
                  </td>
                )}
              </tr>

              {/* LIABILITIES SECTION */}
              <tr id="liabilities-section">
                <td colSpan={showComparative ? 3 : 2} className="pt-5 pb-2 font-bold uppercase">
                  LIABILITIES
                </td>
              </tr>

              {/* 1. CURRENT LIABILITIES */}
              <tr>
                <td colSpan={showComparative ? 3 : 2} className="pt-2 pb-2 font-bold">
                  Current Liabilities
                </td>
              </tr>

              {sectionsHierarchy['Current Liabilities'] &&
                Object.entries(sectionsHierarchy['Current Liabilities']).map(([groupName, subgroups]) => {
                  if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                  const grpCurr = sumSubgroupsNet(subgroups, reportCurrent);
                  const grpPrior = sumSubgroupsNet(subgroups, reportPrior);
                  return (
                    <React.Fragment key={groupName}>
                      <tr>
                        <td className="pt-3 pb-1 pl-10 font-bold">
                          {groupName}
                        </td>
                        <td className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                          {formatFSNumber(grpCurr)}
                        </td>
                        {showComparative && (
                          <td className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                            {formatFSNumber(grpPrior)}
                          </td>
                        )}
                      </tr>

                      {Object.entries(subgroups).map(([subgroupName, items]) => {
                        if (hideZeroRows && !isSubgroupVisible(items)) return null;
                        const showSubgroupHeader = subgroupName !== 'General' && subgroupName !== groupName;
                        const subCurr = sumItemsNet(items, reportCurrent);
                        const subPrior = sumItemsNet(items, reportPrior);
                        return (
                          <React.Fragment key={subgroupName}>
                            {showSubgroupHeader && (
                              <tr>
                                <td className="pt-2 pb-0.5 pl-20 font-normal">
                                  {subgroupName}
                                </td>
                                <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                  {formatFSNumber(subCurr)}
                                </td>
                                {showComparative && (
                                  <td className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                    {formatFSNumber(subPrior)}
                                  </td>
                                )}
                              </tr>
                            )}

                            {renderItemsWithNetValue(items, showSubgroupHeader ? 'pl-32' : 'pl-20', true)}
                          </React.Fragment>
                        );
                      })}
                    </React.Fragment>
                  );
                })}

              {/* Total Current Liabilities */}
              <tr>
                <td className="pt-3 pb-2 pl-10 font-bold">
                  Total Current Liabilities
                </td>
                <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.totalCurrentLiabilities)}
                </td>
                {showComparative && (
                  <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.totalCurrentLiabilities)}
                  </td>
                )}
              </tr>

              {/* Total Non-Current Liabilities */}
              <tr>
                <td className="pt-1 pb-2 pl-10 font-bold">
                  Total Non-Current Liabilities
                </td>
                <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.totalNonCurrentLiabilities)}
                </td>
                {showComparative && (
                  <td className="pt-1 pb-2 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.totalNonCurrentLiabilities)}
                  </td>
                )}
              </tr>

              {/* Total Liabilities */}
              <tr>
                <td className="pt-3 pb-2 pl-10 font-bold">
                  Total Liabilities
                </td>
                <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.totalLiabilities)}
                </td>
                {showComparative && (
                  <td className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.totalLiabilities)}
                  </td>
                )}
              </tr>

              {/* Total Assets less Total Liabilities */}
              <tr>
                <td className="pt-4 pb-2 font-bold">
                  Total Assets less Total Liabilities
                </td>
                <td className="pt-4 pb-2 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.netAssetsEquity)}
                </td>
                {showComparative && (
                  <td className="pt-4 pb-2 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.netAssetsEquity)}
                  </td>
                )}
              </tr>

              {/* NET ASSETS / EQUITY */}
              <tr id="equity-section">
                <td colSpan={showComparative ? 3 : 2} className="pt-4 pb-2 font-bold">
                  Net Assets/Equity
                </td>
              </tr>

              {sectionsHierarchy['Net Assets/Equity'] &&
                Object.entries(sectionsHierarchy['Net Assets/Equity']).map(([groupName, subgroups]) => {
                  const grpCurr = sumSubgroupsNet(subgroups, reportCurrent);
                  const grpPrior = sumSubgroupsNet(subgroups, reportPrior);
                  return (
                    <React.Fragment key={groupName}>
                      <tr>
                        <td className="pt-2 pb-1 pl-10 font-bold">
                          {groupName}
                        </td>
                        <td className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                          {formatFSNumber(grpCurr)}
                        </td>
                        {showComparative && (
                          <td className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                            {formatFSNumber(grpPrior)}
                          </td>
                        )}
                      </tr>

                      {Object.values(subgroups)
                        .flat()
                        .map((item) => {
                          const valCurr = reportCurrent.values[item.id] || 0;
                          const valPrior = reportPrior.values[item.id] || 0;
                          if (hideZeroRows && valCurr === 0 && (!showComparative || valPrior === 0)) {
                            return null;
                          }
                          return (
                            <tr key={item.id}>
                              <td className="py-0.5 pl-20">
                                <span className="fs-name">{item.name}<UacsCode code={item.uacs} show={showUacs} /></span><LineNoteMark itemId={item.id} name={item.name} />
                              </td>
                              <td className="py-0.5 px-4 text-right tabular-nums">
                                <CorrectableAmount itemId={item.id}>{formatFSNumber(valCurr)}</CorrectableAmount>
                              </td>
                              {showComparative && (
                                <td className="py-0.5 px-4 text-right tabular-nums">
                                  {formatFSNumber(valPrior)}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}

              {/* Total Net Assets/Equity */}
              <tr>
                <td className="pt-4 pb-3 font-bold">
                  Total Net Assets/Equity
                </td>
                <td className="pt-4 pb-3 px-4 text-right font-bold tabular-nums">
                  {formatFSNumber(reportCurrent.netAssetsEquity)}
                </td>
                {showComparative && (
                  <td className="pt-4 pb-3 px-4 text-right font-bold tabular-nums">
                    {formatFSNumber(reportPrior.netAssetsEquity)}
                  </td>
                )}
              </tr>
            </tbody>
          </table>
        </div>
        )}
        </div>
      </div>
    </div>
    </LineNoteProvider>
    </CorrectionContext.Provider>
  );
};
