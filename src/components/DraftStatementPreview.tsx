import { selectOnFocus } from '../utils/selectOnFocus';
import { IS_FUNDS_APP } from '../appVariant';
import React, { useEffect, useMemo, useState } from 'react';
import { getComparativeYear } from '../utils/yearUtils';
import type { FinancialStatementType } from './FinancialStatementSidebar';
import { singleOfficeHeaderLines } from '../utils/statementHeader';
import { StatementAccountPicker } from './StatementAccountPicker';
import { LineNoteMark, LineNoteProvider } from './LineNotes';
import { RepeatedAccountPanel } from './RepeatedAccountPanel';
import { useCondensedNotes } from '../hooks/useCondensedNotes';
import { FinancialDataStore, LineItemDefinition, StatementType } from '../types/fs';
import { AGGREGATED_ACCUMULATED_DEPRECIATION_ID } from '../data/defaultLineItems';
import { YearImportColumnTarget, ExtractedPositionRow, normalizeAliasKey } from '../utils/excelImportPosition';
import { calculateReport, CalculatedReport } from '../utils/calculations';
import { calculateCashFlowsSummary, CashFlowsSummary } from '../utils/cashFlowCalculations';
import { calculateNetAssetsSummary, NetAssetsSummary } from '../utils/netAssetsCalculations';
import { accountBlockHover } from '../utils/accountBlocks';
import { useStatementTextSize } from './StatementTextSize';
import { arrangeStatementRows, isOtherReceivablesGroup, nextAccountBlock } from '../utils/statementRows';
import { setShowUacs, useEmptyLineChoices, useShowUacs } from '../utils/displaySettings';
import { UacsCode } from './UacsCode';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import {
  buildCondensedPerformanceStructure,
} from '../utils/condensedPerformance';
import {
  CondensedCashFlowRowSpec,
  buildCondensedCashFlowsStructure,
} from '../utils/condensedCashFlows';
import {
  FileText,
  Search,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Check,
  Pencil,
  ArrowRightLeft,
  Split,
} from 'lucide-react';

export type DraftAuditFlagKey =
  | 'position_equation'
  | 'position_assets'
  | 'perf_revenue'
  | 'perf_expenses'
  | 'perf_surplus'
  | 'cf_net_change';

export interface DraftAuditColumnMarker {
  colKey: string;
  yearLabel: string;
  isHealthy: boolean;
  issues: string[];
  rowFlags?: Partial<Record<DraftAuditFlagKey, string>>;
}

interface DraftStatementPreviewProps {
  /** Year columns that still have a combined (aggregated) depreciation amount, for "Break down". */
  breakDownYears?: { targetId: string; year: string }[];
  onBreakDown?: (targetId: string) => void;
  statementType?: StatementType;
  divisionId?: string;
  dataStore?: FinancialDataStore;
  divisionName: string;
  selectedYear: string;
  encodableItems: LineItemDefinition[];
  rows: ExtractedPositionRow[];
  enabledTargets: YearImportColumnTarget[];
  unmatchedCount: number;
  duplicateCount: number;
  /** Accounts that appear more than once in the uploaded file (flagged on the statement until fixed). */
  repeatedItemIds?: Set<string>;
  /** Repeated accounts the user chose to add together. */
  combinedItemIds?: Set<string>;
  onCombineRepeated?: (lineItemId: string) => void;
  onUncombineRepeated?: (lineItemId: string) => void;
  /** Whether an amount on the statement can be typed over, and the file's own value for it. */
  getAmountSource?: (
    lineItemId: string,
    targetId: string,
    shownValue: number
  ) => { editable: boolean; value: number | null; changed: boolean; reason?: string };
  /** Saves an amount typed on the statement (into the matching row of the file, or a new line). */
  onEditAmount?: (lineItemId: string, targetId: string, rawInput: string, accountName: string) => void;
  /** Moves a line of the file to another account, picked from the account's name on the statement. */
  onChangeAccount?: (rowId: string, lineItemId: string) => void;
  /** Leaves a line of the file out of the upload (from the account list on the statement). */
  onRemoveRow?: (rowId: string) => void;
  /** Lines whose chosen account will be used again on later uploads (kept when the upload is saved). */
  rememberByRowId?: Record<string, boolean>;
  onRememberChange?: (rowId: string, remember?: boolean) => void;
  auditMarkersByColKey?: Record<string, DraftAuditColumnMarker>;
  activeAuditScrollTarget?: { anchorId: string; nonce: number } | null;
  onInspectDiscrepancy?: (flagKey: DraftAuditFlagKey, colKey: string) => void;
  manualBegCash2024?: number | null;
  onUpdateBegCash2024?: (amount: number) => void;
  manualBegNetAssets2024?: number | null;
  onUpdateBegNetAssets2024?: (amount: number) => void;
  onTransferMiscIncome?: (
    direction: 'to_non_op' | 'to_revenue',
    targetColIds?: string[]
  ) => void;
  onBackToAccounts: (filterNeedsReview?: boolean) => void;
}


const DRAFT_STATEMENT_TITLES: Record<StatementType, { condensed: string; detailed: string }> = {
  position: {
    condensed: 'Statement of Financial Position',
    detailed: 'Detailed Statement of Financial Position',
  },
  performance: {
    condensed: 'Condensed Statement of Financial Performance',
    detailed: 'Detailed Statement of Financial Performance',
  },
  cash_flows: {
    condensed: 'Condensed Statement of Cash Flows',
    detailed: 'Detailed Statement of Cash Flows',
  },
  net_assets: {
    condensed: 'Statement of Changes in Net Assets/Equity',
    detailed: 'Statement of Changes in Net Assets/Equity',
  },
  budget_comparison: {
    condensed: 'Statement of Comparison of Budget and Actual Amounts',
    detailed: 'Statement of Comparison of Budget and Actual Amounts',
  },
};

export const DraftStatementPreview: React.FC<DraftStatementPreviewProps> = ({
  breakDownYears,
  onBreakDown,
  statementType = 'position',
  divisionId = 'draft',
  dataStore,
  divisionName,
  selectedYear,
  encodableItems,
  rows,
  enabledTargets,
  unmatchedCount,
  duplicateCount,
  repeatedItemIds,
  combinedItemIds,
  onCombineRepeated,
  onUncombineRepeated,
  getAmountSource,
  onEditAmount,
  onChangeAccount,
  onRemoveRow,
  rememberByRowId,
  onRememberChange,
  auditMarkersByColKey,
  activeAuditScrollTarget = null,
  onInspectDiscrepancy,
  manualBegCash2024 = null,
  onUpdateBegCash2024,
  manualBegNetAssets2024 = null,
  onUpdateBegNetAssets2024,
  onTransferMiscIncome,
  onBackToAccounts,
}) => {
  const [statementZoom] = useStatementTextSize('upload_review');
  // Amounts on the statement can be clicked and typed over (Enter saves, Esc cancels)
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const amountCell = (
    item: { id: string; name: string },
    colKey: string,
    val: number,
    contra?: boolean
  ): React.ReactNode => {
    const diff = savedDiff(item.id, colKey, val);
    const plain = formatFSNumber(val, contra);
    // An amount that differs from the one already saved in the app is marked (screen only); nothing is changed
    const marked: React.ReactNode = diff ? (
      <span
        data-saved-diff={item.id}
        title={`Different from the app: FY ${diff.year} has ${formatFSNumber(diff.saved, contra)} saved for this account. This file has ${plain}.`}
        className="saved-diff"
      >
        {plain}
      </span>
    ) : null;
    // Region VI app: the amount saved now shows in small grey text under the marked one
    const shown: React.ReactNode = !diff ? (
      plain
    ) : IS_FUNDS_APP ? (
      marked
    ) : (
      <span className="inline-flex flex-col items-end leading-tight">
        {marked}
        <span className="saved-was print:hidden">was {formatFSNumber(diff.saved, contra)}</span>
      </span>
    );
    if (!getAmountSource || !onEditAmount) return shown;
    const key = `${item.id}::${colKey}`;
    if (editingCell === key) {
      const commit = () => {
        onEditAmount(item.id, colKey, editText, item.name);
        setEditingCell(null);
      };
      return (
        <input
          autoFocus
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          onFocus={selectOnFocus}
          inputMode="decimal"
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditingCell(null);
          }}
          onBlur={commit}
          aria-label={`New amount for ${item.name}`}
          className="print:hidden w-36 text-right font-mono text-[11pt] px-1.5 py-0.5 rounded border-2 border-blue-600 bg-yellow-50 outline-none"
        />
      );
    }
    const src = getAmountSource(item.id, colKey, val);
    if (!src.editable) return <span title={src.reason}>{shown}</span>;
    return (
      <button
        type="button"
        onClick={() => {
          setEditText(src.value == null ? '' : String(src.value));
          setEditingCell(key);
        }}
        title={src.changed ? 'Changed from the Excel value. Click to change again.' : 'Click to change this amount'}
        className={`px-1 -mx-1 rounded cursor-text tabular-nums hover:outline hover:outline-1 hover:outline-blue-500 hover:bg-blue-50 print:bg-transparent print:outline-none ${
          src.changed ? 'bg-yellow-200' : ''
        }`}
      >
        {shown}
      </button>
    );
  };

  // Net Assets/Equity lines: clickable like the other statements (Region VI app only for now)
  const naCell = (item: { id: string; name: string }, colKey: string, val: number): React.ReactNode =>
    amountCell(item, colKey, val);

  // Account names can be clicked to browse the accounts and move that line of the file to another one
  const [browsing, setBrowsing] = useState<{ itemId: string; anchor: HTMLElement; rowId?: string } | null>(null);
  // The repeated account whose rows are being separated
  const [separatingId, setSeparatingId] = useState<string | null>(null);
  // Lines moved here, with where they were first (and whether that was being remembered), for Undo
  const [moves, setMoves] = useState<Record<string, { rawName: string; fromId: string; remembered?: boolean }>>({});
  const fileRowsByItemId = useMemo(() => {
    const map = new Map<string, ExtractedPositionRow[]>();
    rows.forEach((r) => {
      if (!r.included || !r.selectedLineItemId) return;
      map.set(r.selectedLineItemId, [...(map.get(r.selectedLineItemId) || []), r]);
    });
    return map;
  }, [rows]);
  const usedItemIds = useMemo(() => new Set(fileRowsByItemId.keys()), [fileRowsByItemId]);

  const movedRowsUnder = (itemId: string) =>
    (fileRowsByItemId.get(itemId) || []).filter((r) => {
      const move = moves[r.rowId];
      return move && move.rawName === r.rawName && move.fromId !== itemId;
    });

  const moveRow = (row: ExtractedPositionRow, toId: string) => {
    const earlier = moves[row.rowId]?.rawName === row.rawName ? moves[row.rowId] : undefined;
    const move = earlier || {
      rawName: row.rawName,
      fromId: row.selectedLineItemId,
      remembered: rememberByRowId?.[row.rowId],
    };
    onChangeAccount?.(row.rowId, toId);
    if (toId === move.fromId) onRememberChange?.(row.rowId, move.remembered);
    setBrowsing(null);
    setMoves((prev) => {
      const { [row.rowId]: _old, ...others } = prev;
      return toId === move.fromId ? others : { ...others, [row.rowId]: move };
    });
    // Follow the line to its new place on the statement
    window.setTimeout(() => {
      document.querySelector(`[data-statement-account="${toId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  // Accounts of the same name in other parts of the statement (Miscellaneous Income is in two)
  const placementsFor = (item: { id: string; name: string }): LineItemDefinition[] => {
    const key = normalizeAliasKey(item.name);
    const same = encodableItems.filter((i) => normalizeAliasKey(i.name) === key);
    return same.length > 1 && same.length <= 4 ? same : [];
  };

  // An account name on the statement, with a visible flag while it still needs fixing
  const nameWithIssue = (item: { id: string; name: string; uacs?: string }): React.ReactNode => (
    <>
      {onChangeAccount && fileRowsByItemId.has(item.id) ? (
        <button
          type="button"
          data-statement-account={item.id}
          aria-haspopup="dialog"
          aria-expanded={browsing?.itemId === item.id}
          onClick={(e) => {
            const anchor = e.currentTarget;
            setBrowsing((prev) => (prev?.itemId === item.id ? null : { itemId: item.id, anchor }));
          }}
          title="Click to choose a different account for this line"
          className={`group inline text-left px-1 -mx-1 rounded cursor-pointer hover:outline hover:outline-1 hover:outline-blue-500 hover:bg-blue-50 print:bg-transparent print:outline-none ${
            browsing?.itemId === item.id ? 'outline outline-1 outline-blue-500 bg-blue-50' : ''
          }`}
        >
          {item.name}
          <ChevronDown className="print:hidden inline w-3.5 h-3.5 ml-1 align-middle text-blue-700 opacity-40 group-hover:opacity-100" aria-hidden="true" />
        </button>
      ) : (
        item.name
      )}
      <UacsCode code={item.uacs} show={showUacs} />
      <LineNoteMark itemId={item.id} name={item.name} />
      {movedRowsUnder(item.id).map((r) => {
        const sameName = r.aliasKey
          ? rows.filter((o) => o.included && o.aliasKey === r.aliasKey).length
          : 0;
        return (
          <span
            key={r.rowId}
            data-moved-row={r.rowId}
            className="print:hidden my-1 block w-fit max-w-full px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-950 font-sans not-italic text-xs font-semibold"
          >
            <span className="block">
              Moved here.{' '}
              <button
                type="button"
                onClick={() => moveRow(r, moves[r.rowId].fromId)}
                className="underline font-bold cursor-pointer"
              >
                Undo
              </button>
            </span>
            {onRememberChange && r.aliasKey && (
              <label className="mt-1 flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(rememberByRowId?.[r.rowId])}
                  onChange={(e) => onRememberChange(r.rowId, e.target.checked)}
                  className="mt-px w-4 h-4 shrink-0 cursor-pointer"
                />
                <span>
                  Remember this: next time, put &quot;{r.rawName.replace(/\s+/g, ' ').trim()}&quot; from Excel here
                  {sameName > 1 && (
                    <span className="block font-normal">
                      Your file uses this name {sameName} times. This would apply to all of them.
                    </span>
                  )}
                </span>
              </label>
            )}
          </span>
        );
      })}
      {(repeatedItemIds?.has(item.id) || combinedItemIds?.has(item.id)) && (
        <button
          type="button"
          data-repeated-account={item.id}
          data-combined={combinedItemIds?.has(item.id) || undefined}
          aria-expanded={separatingId === item.id}
          onClick={() => setSeparatingId((prev) => (prev === item.id ? null : item.id))}
          className={`print:hidden ml-2 inline-flex items-center gap-1 align-middle px-1.5 py-0.5 rounded-md border font-sans text-[11px] font-bold cursor-pointer ${
            repeatedItemIds?.has(item.id)
              ? 'bg-amber-100 hover:bg-amber-200 border-amber-400 text-amber-900'
              : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400 text-emerald-900'
          }`}
          title="See the rows from your file, then move or combine them"
        >
          {repeatedItemIds?.has(item.id) ? (
            <>
              <AlertTriangle className="w-3 h-3" />
              {fileRowsByItemId.get(item.id)?.length === 2
                ? 'Twice in your file'
                : `${fileRowsByItemId.get(item.id)?.length} times in your file`}
            </>
          ) : (
            <>
              <Check className="w-3 h-3" />
              {fileRowsByItemId.get(item.id)?.length} rows combined
            </>
          )}
          {separatingId === item.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      )}
      {separatingId === item.id && (fileRowsByItemId.get(item.id)?.length || 0) > 1 && (
        <RepeatedAccountPanel
          accountId={item.id}
          rows={fileRowsByItemId.get(item.id)!}
          columns={orderedColumns}
          placements={placementsFor(item)}
          isCombined={Boolean(combinedItemIds?.has(item.id))}
          onMove={moveRow}
          onBrowse={(row, anchor) => setBrowsing({ itemId: item.id, anchor, rowId: row.rowId })}
          onCombine={() => {
            onCombineRepeated?.(item.id);
            setSeparatingId(null);
          }}
          onUncombine={() => onUncombineRepeated?.(item.id)}
        />
      )}
    </>
  );

  const [isCondensed, setIsCondensed] = useState(false);
  const [hideZeroRows, setHideZeroRows] = useState(true);
  const showEmpty = useEmptyLineChoices();
  const isUacsOn = useShowUacs();
  const canShowUacs = !isCondensed && encodableItems.some((i) => i.uacs);
  const showUacs = canShowUacs && isUacsOn;
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedDraftAggIds, setExpandedDraftAggIds] = useState<Record<string, boolean>>({});
  const [isEditingJan1_2024, setIsEditingJan1_2024] = useState(false);
  const [jan1_2024Input, setJan1_2024Input] = useState('');
  const [isEditingNaJan1_2024, setIsEditingNaJan1_2024] = useState(false);
  const [naJan1_2024Input, setNaJan1_2024Input] = useState('');
  const [pulsedAnchorId, setPulsedAnchorId] = useState<string | null>(null);
  const [condensedNotes, setCondensedNote] = useCondensedNotes();

  useEffect(() => {
    if (!activeAuditScrollTarget?.anchorId) return;
    const { anchorId } = activeAuditScrollTarget;
    let clearTimer: number | undefined;
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(anchorId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setPulsedAnchorId(anchorId);
        clearTimer = window.setTimeout(() => {
          setPulsedAnchorId((prev) => (prev === anchorId ? null : prev));
        }, 2600);
      }
    }, 60);
    return () => {
      window.clearTimeout(scrollTimer);
      if (clearTimer !== undefined) window.clearTimeout(clearTimer);
    };
  }, [activeAuditScrollTarget]);

  const handleNoteChange = setCondensedNote;

  const aggBreakdownRowByItemId = useMemo(() => {
    const map: Record<string, ExtractedPositionRow> = {};
    const rowsByItemId = new Map<string, ExtractedPositionRow[]>();
    rows.forEach((r) => {
      if (!r.included || !r.selectedLineItemId) return;
      if (r.aggregationBreakdown) {
        map[r.selectedLineItemId] = r;
      }
      const list = rowsByItemId.get(r.selectedLineItemId) || [];
      list.push(r);
      rowsByItemId.set(r.selectedLineItemId, list);
    });

    rowsByItemId.forEach((groupRows, itemId) => {
      if (map[itemId] || groupRows.length < 2) return;
      const itemDef = encodableItems.find((i) => i.id === itemId);
      const resolvedAmountsByTargetId: Record<string, number | null> = {};
      const wasAggregatedByTargetId: Record<string, boolean> = {};
      enabledTargets.forEach((t) => {
        let sum = 0;
        let hasAny = false;
        groupRows.forEach((r) => {
          const val = r.amountsByTargetId[t.id];
          if (val !== null && val !== undefined) {
            sum += itemDef?.isContra ? Math.abs(val) : val;
            hasAny = true;
          }
        });
        resolvedAmountsByTargetId[t.id] = hasAny ? Math.round(sum * 10000) / 10000 : null;
        wasAggregatedByTargetId[t.id] = hasAny && Math.abs(sum) >= 0.005;
      });
      const rowRefs = groupRows
        .map((r) =>
          r.rowId.startsWith('manual-row-')
            ? r.cleanedName || r.rawName || 'Manual Line'
            : `${r.cleanedName || r.rawName} (Row ${r.excelRowNumber})`
        )
        .join(' + ');
      map[itemId] = {
        ...groupRows[0],
        amountsByTargetId: resolvedAmountsByTargetId,
        aggregationBreakdown: {
          parentItemId: itemId,
          parentLabel: itemDef?.name || groupRows[0].rawName,
          parentRawName: itemDef?.name || groupRows[0].rawName,
          isParentless: true,
          aggregationReason: 'duplicate_entries',
          aggregationNote: `Aggregated from duplicate entries mapped to this account (${rowRefs}).`,
          parentOwnAmountsByTargetId: {},
          resolvedAmountsByTargetId,
          wasAggregatedByTargetId,
          children: groupRows.map((r) => ({
            rawName: r.rawName,
            cleanedName: r.cleanedName,
            excelRowNumber: r.excelRowNumber,
            amountsByTargetId: { ...r.amountsByTargetId },
          })),
        },
      };
    });

    return map;
  }, [rows, encodableItems, enabledTargets]);

  const itemById = useMemo(() => {
    const map = new Map<string, LineItemDefinition>();
    encodableItems.forEach((item) => map.set(item.id, item));
    return map;
  }, [encodableItems]);

  // Sort enabled columns descending by fiscal year (e.g., 2025 then 2024)
  const orderedColumns = useMemo(() => {
    const yearCounts = new Map<string, number>();
    enabledTargets.forEach((t) => {
      yearCounts.set(t.targetYear, (yearCounts.get(t.targetYear) || 0) + 1);
    });

    return [...enabledTargets]
      .sort((a, b) => Number(b.targetYear) - Number(a.targetYear))
      .map((target) => ({
        target,
        colKey: target.id,
        label:
          (yearCounts.get(target.targetYear) || 0) > 1
            ? `${target.targetYear} (Col ${target.colLetter})`
            : target.targetYear,
      }));
  }, [enabledTargets]);

  // Years in this file that already have amounts saved in the app for this office: the file's
  // amounts are compared with them, and differences are marked on the statement
  const savedYearByColKey = useMemo(() => {
    const map = new Map<string, string>();
    if (!dataStore) return map;
    orderedColumns.forEach(({ target, colKey }) => {
      const saved = dataStore[target.targetYear]?.[divisionId];
      if (saved && Object.values(saved).some((v) => typeof v === 'number' && Math.abs(v) >= 0.005)) {
        map.set(colKey, target.targetYear);
      }
    });
    return map;
  }, [dataStore, divisionId, orderedColumns]);
  const savedDiff = (itemId: string, colKey: string, fileValue: number) => {
    const year = savedYearByColKey.get(colKey);
    if (!year) return null;
    const saved = dataStore?.[year]?.[divisionId]?.[itemId] || 0;
    const contra = itemById.get(itemId)?.isContra;
    const a = contra ? Math.abs(fileValue) : fileValue;
    const b = contra ? Math.abs(saved) : saved;
    return Math.abs(a - b) >= 0.005 ? { year, saved: b } : null;
  };

  // Build temporary FinancialDataStore from included + matched rows and calculate reports
  const reportsByColKey = useMemo(() => {
    const draftStore: FinancialDataStore = {};

    orderedColumns.forEach(({ target, colKey }) => {
      const divEntries: { [lineItemId: string]: number } = {};

      rows.forEach((r) => {
        if (!r.included || !r.selectedLineItemId) return;
        const amt = r.amountsByTargetId[target.id];
        if (amt === null || amt === undefined || Math.abs(amt) < 0.005) return;

        const itemDef = itemById.get(r.selectedLineItemId);
        const normalizedAmt = itemDef?.isContra ? Math.abs(amt) : amt;
        divEntries[r.selectedLineItemId] =
          Math.round(((divEntries[r.selectedLineItemId] || 0) + normalizedAmt) * 10000) / 10000;
      });

      draftStore[colKey] = { draft: divEntries };
    });

    const result: Record<string, CalculatedReport> = {};
    orderedColumns.forEach(({ colKey }) => {
      result[colKey] = calculateReport(encodableItems, draftStore, colKey, 'draft');
    });
    return result;
  }, [orderedColumns, rows, itemById, encodableItems]);

  // Build merged FinancialDataStore keyed by fiscal year so Cash Flows & Net Assets chain Jan 1 accurately across uploaded columns + existing DB
  const { cashFlowsSummaryByColKey, netAssetsSummaryByColKey } = useMemo(() => {
    const mergedStore: FinancialDataStore = {};
    if (dataStore) {
      Object.entries(dataStore).forEach(([yr, divMap]) => {
        if (divMap[divisionId]) {
          mergedStore[yr] = { [divisionId]: { ...divMap[divisionId] } };
        }
      });
    }

    orderedColumns.forEach(({ target }) => {
      const existingForYear = mergedStore[target.targetYear]?.[divisionId] || {};
      const nextForYear: Record<string, number> = { ...existingForYear };

      // Preserve existing Jan 1 beginning balance if stored, but replace encodable statement items with uploaded amounts
      encodableItems.forEach((item) => {
        if (item.id === 'cf-sum-beg-cash' || item.id === 'na-beg-balance') return;
        delete nextForYear[item.id];
      });

      rows.forEach((r) => {
        if (!r.included || !r.selectedLineItemId) return;
        if (
          (statementType === 'cash_flows' &&
            r.selectedLineItemId === 'cf-sum-beg-cash' &&
            target.targetYear !== '2024') ||
          (statementType === 'net_assets' &&
            r.selectedLineItemId === 'na-beg-balance' &&
            target.targetYear !== '2024')
        ) {
          return;
        }
        const amt = r.amountsByTargetId[target.id];
        if (amt === null || amt === undefined || Math.abs(amt) < 0.005) return;
        const itemDef = itemById.get(r.selectedLineItemId);
        const normalizedAmt = itemDef?.isContra ? Math.abs(amt) : amt;
        nextForYear[r.selectedLineItemId] =
          Math.round(((nextForYear[r.selectedLineItemId] || 0) + normalizedAmt) * 10000) / 10000;
      });

      if (
        statementType === 'cash_flows' &&
        target.targetYear === '2024' &&
        manualBegCash2024 !== null &&
        manualBegCash2024 !== undefined
      ) {
        nextForYear['cf-sum-beg-cash'] = manualBegCash2024;
      }
      if (
        statementType === 'net_assets' &&
        target.targetYear === '2024' &&
        manualBegNetAssets2024 !== null &&
        manualBegNetAssets2024 !== undefined
      ) {
        nextForYear['na-beg-balance'] = manualBegNetAssets2024;
      }

      mergedStore[target.targetYear] = { [divisionId]: nextForYear };
    });

    const cfMap: Record<string, CashFlowsSummary> = {};
    const naMap: Record<string, NetAssetsSummary> = {};

    orderedColumns.forEach(({ target, colKey }) => {
      const colStore: FinancialDataStore = { ...mergedStore };
      // Ensure exact target column entries apply even if two columns map to same year
      const colEntries: Record<string, number> = { ...(mergedStore[target.targetYear]?.[divisionId] || {}) };
      encodableItems.forEach((item) => {
        if (item.id === 'cf-sum-beg-cash' || item.id === 'na-beg-balance') return;
        delete colEntries[item.id];
      });
      rows.forEach((r) => {
        if (!r.included || !r.selectedLineItemId) return;
        if (
          (statementType === 'cash_flows' &&
            r.selectedLineItemId === 'cf-sum-beg-cash' &&
            target.targetYear !== '2024') ||
          (statementType === 'net_assets' &&
            r.selectedLineItemId === 'na-beg-balance' &&
            target.targetYear !== '2024')
        ) {
          return;
        }
        const amt = r.amountsByTargetId[target.id];
        if (amt === null || amt === undefined || Math.abs(amt) < 0.005) return;
        const itemDef = itemById.get(r.selectedLineItemId);
        const normalizedAmt = itemDef?.isContra ? Math.abs(amt) : amt;
        colEntries[r.selectedLineItemId] =
          Math.round(((colEntries[r.selectedLineItemId] || 0) + normalizedAmt) * 10000) / 10000;
      });
      if (
        statementType === 'cash_flows' &&
        target.targetYear === '2024' &&
        manualBegCash2024 !== null &&
        manualBegCash2024 !== undefined
      ) {
        colEntries['cf-sum-beg-cash'] = manualBegCash2024;
      }
      if (
        statementType === 'net_assets' &&
        target.targetYear === '2024' &&
        manualBegNetAssets2024 !== null &&
        manualBegNetAssets2024 !== undefined
      ) {
        colEntries['na-beg-balance'] = manualBegNetAssets2024;
      }
      colStore[target.targetYear] = { [divisionId]: colEntries };

      if (statementType === 'cash_flows') {
        cfMap[colKey] = calculateCashFlowsSummary(encodableItems, colStore, target.targetYear, divisionId);
      } else if (statementType === 'net_assets') {
        naMap[colKey] = calculateNetAssetsSummary(colStore, target.targetYear, divisionId);
      }
    });

    return { cashFlowsSummaryByColKey: cfMap, netAssetsSummaryByColKey: naMap };
  }, [dataStore, divisionId, orderedColumns, encodableItems, rows, itemById, statementType, manualBegCash2024, manualBegNetAssets2024]);

  // Group encodable Statement of Financial Position items hierarchically
  const sectionsHierarchy = useMemo(() => {
    type Tree = {
      [subsection: string]: {
        [group: string]: {
          [subgroup: string]: LineItemDefinition[];
        };
      };
    };
    const tree: Tree = {};
    encodableItems.forEach((item) => {
      const sub = item.subsection;
      const grp = item.group;
      const subgrp = item.subgroup || 'General';
      if (!tree[sub]) tree[sub] = {};
      if (!tree[sub][grp]) tree[sub][grp] = {};
      if (!tree[sub][grp][subgrp]) tree[sub][grp][subgrp] = [];
      tree[sub][grp][subgrp].push(item);
    });
    return tree;
  }, [encodableItems]);

  const formatFSNumber = (val: number, isContra?: boolean): string => {
    if (!val || Math.abs(val) < 0.005) return '-';
    if (isContra && val > 0) return `(${formatAccounting(val)})`;
    return formatAccounting(val);
  };

  const hasAggregatedDep = useMemo(() => {
    return orderedColumns.some(
      ({ colKey }) =>
        Math.abs(reportsByColKey[colKey]?.values[AGGREGATED_ACCUMULATED_DEPRECIATION_ID] || 0) >=
        0.005
    );
  }, [orderedColumns, reportsByColKey]);

  const isItemVisible = (item: LineItemDefinition): boolean => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matches =
        item.name.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.subgroup && item.subgroup.toLowerCase().includes(q));
      if (!matches) return false;
    }
    const isNonZero = orderedColumns.some(({ colKey }) => {
      const v = reportsByColKey[colKey]?.values[item.id] || 0;
      return Math.abs(v) >= 0.005;
    });
    if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
      return isNonZero;
    }
    if (!hideZeroRows) return true;
    return isNonZero;
  };

  const isSubgroupVisible = (items: LineItemDefinition[]) => items.some(isItemVisible);

  const isGroupVisible = (subgroups: { [subgroup: string]: LineItemDefinition[] }) =>
    Object.values(subgroups).some(isSubgroupVisible);

  const sumItemsNet = (items: LineItemDefinition[], report: CalculatedReport): number =>
    items.reduce((sum, item) => {
      const v = report.values[item.id] || 0;
      return sum + (item.isContra ? -v : v);
    }, 0);

  const sumSubgroupsNet = (
    subgroups: { [subgroup: string]: LineItemDefinition[] },
    report: CalculatedReport
  ): number => Object.values(subgroups).reduce((sum, items) => sum + sumItemsNet(items, report), 0);

  const renderDraftAggNotice = (itemId: string) => {
    const sourceRow = aggBreakdownRowByItemId[itemId];
    const breakdown = sourceRow?.aggregationBreakdown;
    if (!sourceRow || !breakdown) return null;

    const activeCols = orderedColumns.filter(({ colKey }) => {
      const val = reportsByColKey[colKey]?.values[itemId] || 0;
      return Math.abs(val) >= 0.005 || breakdown.children.some((c) => Math.abs(c.amountsByTargetId[colKey] || 0) >= 0.005);
    });
    if (activeCols.length === 0) return null;

    const anyWasAggregated = activeCols.some(({ colKey }) => breakdown.wasAggregatedByTargetId[colKey]);
    const isExpanded = Boolean(expandedDraftAggIds[itemId]);

    return (
      <div className="no-print mt-1 mb-1 font-sans">
        <button
          type="button"
          onClick={() =>
            setExpandedDraftAggIds((prev) => ({
              ...prev,
              [itemId]: !prev[itemId],
            }))
          }
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 text-[11px] font-bold transition-colors cursor-pointer"
        >
          <Info className="w-3 h-3 text-sky-700 shrink-0" />
          <span>
            {breakdown.aggregationReason === 'duplicate_entries'
              ? 'Notice: Aggregated from duplicate entries'
              : anyWasAggregated
              ? 'Notice: This account has been aggregated'
              : 'Notice: Parent matched sub-items'}
          </span>
          <span className="text-sky-700 font-semibold">
            ({breakdown.children.length} {breakdown.aggregationReason === 'duplicate_entries' ? 'entr' + (breakdown.children.length === 1 ? 'y' : 'ies') : `sub-item${breakdown.children.length === 1 ? '' : 's'}`})
          </span>
          {isExpanded ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
        </button>

        {isExpanded && (
          <div className="mt-1.5 p-2.5 rounded-lg bg-sky-50/95 border border-sky-300 text-sky-950 text-[11px] max-w-xl space-y-2 shadow-2xs">
            {breakdown.aggregationNote && (
              <div className="text-sky-900 font-semibold border-b border-sky-200 pb-1">
                Note: {breakdown.aggregationNote}
              </div>
            )}
            {activeCols.map(({ colKey, label }) => {
              const parentOrig = breakdown.parentOwnAmountsByTargetId[colKey] || 0;
              const resolvedAmt = sourceRow.amountsByTargetId[colKey] || 0;
              const wasAgg = Boolean(breakdown.wasAggregatedByTargetId[colKey]);
              return (
                <div key={`draft-${itemId}-${colKey}`} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 font-bold text-sky-900">
                    <span>
                      {label} — {wasAgg ? 'Aggregated Total' : 'Parent Verified'}
                    </span>
                    <span className="font-mono">₱ {formatAccounting(resolvedAmt)}</span>
                  </div>
                  {(!breakdown.isParentless || Math.abs(parentOrig) >= 0.005) && (
                    <div className="flex items-center justify-between gap-2 text-slate-700 pl-2">
                      <span>Original father account row</span>
                      <span className="font-mono font-semibold">₱ {formatAccounting(parentOrig)}</span>
                    </div>
                  )}
                  {breakdown.children.map((child, idx) => (
                    <div
                      key={`draft-${itemId}-${colKey}-${idx}`}
                      className="flex items-center justify-between gap-2 text-slate-700 pl-2"
                    >
                      <span className="truncate">
                        {child.cleanedName || child.rawName}
                        {child.excelRowNumber ? ` (Row ${child.excelRowNumber})` : ''}
                      </span>
                      <span className="font-mono font-semibold shrink-0">
                        ₱ {formatAccounting(child.amountsByTargetId[colKey] || 0)}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderItemsWithNetValue = (
    items: LineItemDefinition[],
    indentClass: string,
    includeNetValue: boolean
  ) => {
    const isAggregateContraGroup = isOtherReceivablesGroup(items);

    const visibleItems: LineItemDefinition[] = [];
    let baseVisible = false;

    arrangeStatementRows(items, hideZeroRows, showEmpty, (i) =>
      orderedColumns.some(({ colKey }) => Math.abs(reportsByColKey[colKey]?.values[i.id] || 0) >= 0.005)
    ).forEach((item) => {
      if (searchQuery.trim()) {
        if (isItemVisible(item)) visibleItems.push(item);
        return;
      }

      const isNonZero = orderedColumns.some(({ colKey }) => {
        const v = reportsByColKey[colKey]?.values[item.id] || 0;
        return Math.abs(v) >= 0.005;
      });

      if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
        if (isNonZero) visibleItems.push(item);
        return;
      }

      if (!item.isContra) {
        const itemVisible = !hideZeroRows || isNonZero;
        baseVisible = isAggregateContraGroup ? (baseVisible || itemVisible) : itemVisible;
        if (itemVisible) visibleItems.push(item);
      } else if (!hideZeroRows || isNonZero || baseVisible) {
        visibleItems.push(item);
      }
    });

    const renderedRows: React.ReactNode[] = [];
    const runningByCol: Record<string, number> = {};
    let hasContraForCurrentBase = false;
    let block = '';

    visibleItems.forEach((item, idx) => {
      block = nextAccountBlock(block, item, isAggregateContraGroup);
      if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) {
        renderedRows.push(
          <tr key={item.id} className="text-red-700 font-bold">
            <td className={`py-1 ${indentClass} text-red-700 font-bold`}>
              <div>{nameWithIssue(item)}</div>
              <div className="text-[10pt] italic font-bold text-red-700">
                Notice: Temporary combined depreciation — breakdown per PPE pending (excluded from Consolidated FS)
              </div>
              {onBreakDown && breakDownYears && breakDownYears.length > 0 && (
                <div className="print:hidden mt-1.5 flex flex-wrap gap-2">
                  {breakDownYears.map(({ targetId, year }) => (
                    <button
                      key={targetId}
                      type="button"
                      onClick={() => onBreakDown(targetId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10pt] not-italic font-bold rounded-md bg-red-700 hover:bg-red-800 text-white cursor-pointer font-sans"
                    >
                      <Split className="w-3.5 h-3.5" />
                      Break down into PPE accounts (FY {year})
                    </button>
                  ))}
                </div>
              )}
            </td>
            {orderedColumns.map(({ colKey }) => {
              const val = reportsByColKey[colKey]?.values[item.id] || 0;
              return (
                <td key={colKey} className="py-1 px-4 text-right tabular-nums text-red-700 font-bold align-top">
                  {formatFSNumber(val, item.isContra)}
                </td>
              );
            })}
          </tr>
        );
        return;
      }

      if (!item.isContra) {
        orderedColumns.forEach(({ colKey }) => {
          const val = reportsByColKey[colKey]?.values[item.id] || 0;
          runningByCol[colKey] = isAggregateContraGroup
            ? (runningByCol[colKey] || 0) + val
            : val;
        });
        hasContraForCurrentBase = false;
      } else {
        orderedColumns.forEach(({ colKey }) => {
          runningByCol[colKey] =
            (runningByCol[colKey] || 0) - (reportsByColKey[colKey]?.values[item.id] || 0);
        });
        hasContraForCurrentBase = true;
      }

      renderedRows.push(
        <tr key={item.id} data-block={block}>
          <td className={`py-0.5 ${indentClass}`}>{nameWithIssue(item)}</td>
          {orderedColumns.map(({ colKey }) => {
            const val = reportsByColKey[colKey]?.values[item.id] || 0;
            return (
              <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                {amountCell(item, colKey, val, item.isContra)}
              </td>
            );
          })}
        </tr>
      );

      if (includeNetValue && hasContraForCurrentBase) {
        const nextItem = visibleItems[idx + 1];
        if (!nextItem || !nextItem.isContra) {
          renderedRows.push(
            <tr key={`${item.id}-net-value`} data-block={block}>
              <td className={`py-0.5 pb-2 ${indentClass}`}>Net Value</td>
              {orderedColumns.map(({ colKey }) => (
                <td key={colKey} className="py-0.5 pb-2 px-4 text-right tabular-nums">
                  {formatFSNumber(runningByCol[colKey] || 0)}
                </td>
              ))}
            </tr>
          );
          hasContraForCurrentBase = false;
          if (isAggregateContraGroup) {
            orderedColumns.forEach(({ colKey }) => {
              runningByCol[colKey] = 0;
            });
          }
        }
      }
    });

    return renderedRows;
  };

  if (orderedColumns.length === 0) {
    return (
      <div className="py-12 px-6 text-center text-base sm:text-lg text-th-muted font-medium border-2 border-dashed border-th-border-strong rounded-2xl">
        Please open &quot;Columns &amp; Row&quot; above and enable at least one year column to preview the Draft Financial Statement.
      </div>
    );
  }

  const primaryDisplayYear = orderedColumns[0]?.target.targetYear || selectedYear;
  const detailedColSpan = 1 + orderedColumns.length;
  const condensedColSpan = 2 + orderedColumns.length;
  const supportsCondensedToggle =
    statementType === 'position' || statementType === 'performance' || statementType === 'cash_flows';
  const statementTitles = DRAFT_STATEMENT_TITLES[statementType];
  const statementDisplayName = isCondensed && supportsCondensedToggle
    ? statementTitles.condensed
    : statementTitles.detailed;

  const auditMarkerList = orderedColumns
    .map(({ colKey }) => auditMarkersByColKey?.[colKey])
    .filter((m): m is DraftAuditColumnMarker => Boolean(m));
  const auditIssuesList = auditMarkerList.flatMap((m) =>
    m.issues.map((issue) => ({ yearLabel: m.yearLabel, issue }))
  );
  const hasAnyAuditIssue = auditIssuesList.length > 0;

  const getAuditFlag = (colKey: string, flagKey: DraftAuditFlagKey): string | undefined =>
    auditMarkersByColKey?.[colKey]?.rowFlags?.[flagKey];

  const renderInlineAuditBadge = (colKey: string, flagKeys: DraftAuditFlagKey[]) => {
    const flaggedEntries = flagKeys
      .map((k) => {
        const msg = getAuditFlag(colKey, k);
        return msg ? { key: k, msg } : null;
      })
      .filter((v): v is { key: DraftAuditFlagKey; msg: string } => Boolean(v));
    if (flaggedEntries.length === 0) return null;
    return (
      <div className="no-print mt-1 flex flex-col items-end gap-0.5 font-sans">
        {flaggedEntries.map(({ key, msg }) =>
          onInspectDiscrepancy ? (
            <button
              key={key}
              type="button"
              onClick={() => onInspectDiscrepancy(key, colKey)}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 text-[10.5px] font-bold leading-tight text-right cursor-pointer transition-colors"
              title={`${msg} — Click to compare with Excel rows`}
            >
              <AlertTriangle className="w-3 h-3 text-amber-700 shrink-0" />
              <span>{msg}</span>
            </button>
          ) : (
            <span
              key={key}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-400 text-amber-950 text-[10.5px] font-bold leading-tight text-right"
              title={msg}
            >
              <AlertTriangle className="w-3 h-3 text-amber-700 shrink-0" />
              <span>{msg}</span>
            </span>
          )
        )}
      </div>
    );
  };

  // How many amounts of each year differ from what the app already has (shown above the statement)
  const savedDiffSummary = (() => {
    const out: { year: string; count: number }[] = [];
    savedYearByColKey.forEach((year, colKey) => {
      let count = 0;
      encodableItems.forEach((item) => {
        if (savedDiff(item.id, colKey, reportsByColKey[colKey]?.values[item.id] || 0)) count++;
      });
      if (count) out.push({ year, count });
    });
    return out;
  })();

  // Notes go with the newest year in this file, for this office; they show on the report after saving
  const noteYear = orderedColumns[0]?.target.targetYear || selectedYear;

  return (
    <LineNoteProvider year={noteYear} scope={divisionId} reportName={divisionName || 'This office'}>
    <div className="space-y-3.5">
      {savedDiffSummary.length > 0 && (
        <div role="status" className="print:hidden flex items-start gap-3 px-4 py-3 rounded-xl border-2 border-violet-400/70 bg-violet-50 dark:bg-violet-950/40 text-base text-th-text">
          <span className="saved-diff mt-0.5 shrink-0 font-mono text-sm">1,000.00</span>
          <p className="min-w-0">
            {savedDiffSummary.map((d, i) => (
              <React.Fragment key={d.year}>
                {i > 0 && ' '}
                <strong>
                  {d.count} {d.count === 1 ? 'amount' : 'amounts'} for FY {d.year}
                </strong>{' '}
                {d.count === 1 ? 'is' : 'are'} different from what is already saved in the app.
              </React.Fragment>
            ))}{' '}
            {IS_FUNDS_APP
              ? 'They are marked like the box on the left. Point at one to see both amounts. Nothing is changed by this mark.'
              : 'They are marked like the box on the left, with the amount saved now in grey under each one ("was …"). Saving replaces the saved amounts with the ones in this file.'}
          </p>
        </div>
      )}
      {browsing &&
        fileRowsByItemId.get(browsing.itemId)?.some((r) => !browsing.rowId || r.rowId === browsing.rowId) && (
        <StatementAccountPicker
          key={`${browsing.itemId}-${browsing.rowId || ''}`}
          anchor={browsing.anchor}
          currentItemId={browsing.itemId}
          lineItems={encodableItems}
          rows={fileRowsByItemId.get(browsing.itemId)!.filter((r) => !browsing.rowId || r.rowId === browsing.rowId)}
          usedItemIds={usedItemIds}
          onPick={(rowId, toId) => {
            const row = rows.find((r) => r.rowId === rowId);
            if (row) moveRow(row, toId);
          }}
          onRemove={onRemoveRow}
          onClose={() => setBrowsing(null)}
        />
      )}
      {/* Draft Preview Controls Banner */}
      <div className="bg-th-subtle border border-th-border rounded-xl p-3 sm:px-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex-[1_1_16rem] min-w-[min(100%,16rem)] flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-th-accent-text shrink-0" />
            <span className="text-sm sm:text-base font-bold text-th-text truncate">
              {statementDisplayName}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-th-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find account..."
                className="w-full min-h-[36px] pl-8.5 pr-7 py-1 text-xs sm:text-sm font-semibold text-th-text bg-th-input border border-th-border-strong rounded-lg focus:outline-hidden focus:border-th-accent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-th-muted hover:text-th-text cursor-pointer"
                  aria-label="Clear draft search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {supportsCondensedToggle && (
              <div className="inline-flex p-0.5 rounded-lg bg-th-surface border border-th-border-strong shrink-0" role="group" aria-label="Detailed or condensed">
                {[false, true].map((c) => (
                  <button
                    key={String(c)}
                    type="button"
                    aria-pressed={isCondensed === c}
                    onClick={() => setIsCondensed(c)}
                    className={`min-h-[32px] px-3 text-xs sm:text-sm font-bold rounded-md transition-colors cursor-pointer ${
                      isCondensed === c ? 'bg-th-accent text-th-accent-fg shadow-2xs' : 'text-th-text hover:bg-th-subtle'
                    }`}
                  >
                    {c ? 'Condensed' : 'Detailed'}
                  </button>
                ))}
              </div>
            )}

            <label className="inline-flex items-center gap-2 min-h-[36px] px-2.5 text-xs sm:text-sm font-bold text-th-text cursor-pointer whitespace-nowrap select-none">
              <input
                type="checkbox"
                checked={!hideZeroRows}
                onChange={(e) => setHideZeroRows(!e.target.checked)}
                className="w-4 h-4 accent-[var(--t-accent)] cursor-pointer"
              />
              Show ₱0 lines
            </label>
            {canShowUacs && (
              <label className="inline-flex items-center gap-2 min-h-[36px] px-2.5 text-xs sm:text-sm font-bold text-th-text cursor-pointer whitespace-nowrap select-none">
                <input
                  type="checkbox"
                  checked={isUacsOn}
                  onChange={(e) => setShowUacs(e.target.checked)}
                  className="w-4 h-4 accent-[var(--t-accent)] cursor-pointer"
                />
                Show UACS codes
              </label>
            )}
          </div>
        </div>

        {/* Compact Jump Links + Audit Check Status */}
        <div className="pt-2 border-t border-th-border flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-2 font-semibold text-th-text">
            {statementType === 'position' && (
              <>
                <a href="#draft-assets-section" className="hover:text-th-accent-text underline">
                  Assets
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-liabilities-section" className="hover:text-th-accent-text underline">
                  Liabilities
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-equity-section" className="hover:text-th-accent-text underline">
                  Equity
                </a>
              </>
            )}
            {statementType === 'performance' && (
              <>
                <a href="#draft-revenue-section" className="hover:text-th-accent-text underline">
                  Revenue
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-expenses-section" className="hover:text-th-accent-text underline">
                  Operating Expenses
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-surplus-section" className="hover:text-th-accent-text underline">
                  Surplus/(Deficit)
                </a>
              </>
            )}
            {statementType === 'cash_flows' && (
              <>
                <a href="#draft-cf-operating" className="hover:text-th-accent-text underline">
                  Operating
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-cf-investing" className="hover:text-th-accent-text underline">
                  Investing
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-cf-financing" className="hover:text-th-accent-text underline">
                  Financing
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-cf-reconciliation" className="hover:text-th-accent-text underline">
                  Cash Reconciliation
                </a>
              </>
            )}
            {statementType === 'net_assets' && (
              <>
                <a href="#draft-na-beginning" className="hover:text-th-accent-text underline">
                  Restated Balance
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-na-changes" className="hover:text-th-accent-text underline">
                  Calendar Year Changes
                </a>
                <span className="text-th-muted" aria-hidden="true">·</span>
                <a href="#draft-na-ending" className="hover:text-th-accent-text underline">
                  Ending Balance
                </a>
              </>
            )}
            {statementType === 'performance' &&
              onTransferMiscIncome &&
              (() => {
                const revMiscSet = new Set(
                  encodableItems
                    .filter(
                      (i) =>
                        i.section === 'REVENUE' &&
                        (i.id === 'perf-rev-misc' ||
                          i.name.trim().toLowerCase() === 'miscellaneous income')
                    )
                    .map((i) => i.id)
                );
                const nonOpMiscSet = new Set(
                  encodableItems
                    .filter(
                      (i) =>
                        i.section === 'NON_OPERATING' &&
                        (i.id === 'perf-nonop-sale-misc' ||
                          i.name.trim().toLowerCase() === 'miscellaneous income')
                    )
                    .map((i) => i.id)
                );
                if (revMiscSet.size === 0 || nonOpMiscSet.size === 0) return null;
                const revActiveCols = orderedColumns.filter(({ colKey }) =>
                  Array.from(revMiscSet).some(
                    (id) => Math.abs(reportsByColKey[colKey]?.values[id] || 0) >= 0.005
                  )
                );
                const nonOpActiveCols = orderedColumns.filter(({ colKey }) =>
                  Array.from(nonOpMiscSet).some(
                    (id) => Math.abs(reportsByColKey[colKey]?.values[id] || 0) >= 0.005
                  )
                );
                if (revActiveCols.length === 0 && nonOpActiveCols.length === 0) return null;
                return (
                  <>
                    {revActiveCols.length > 0 && (
                      <>
                        <span className="text-th-muted" aria-hidden="true">·</span>
                        <div className="inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/10 border border-sky-500/35">
                          <span className="inline-flex items-center gap-1 text-sky-900 dark:text-sky-200 text-xs font-bold whitespace-nowrap mr-0.5">
                            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                            <span>Misc. → Non-Op:</span>
                          </span>
                          {revActiveCols.map((col) => (
                            <button
                              key={`toolbar-rev-${col.colKey}`}
                              type="button"
                              onClick={() => onTransferMiscIncome('to_non_op', [col.colKey])}
                              className="px-2 py-0.5 rounded-md bg-th-surface hover:bg-sky-500/20 border border-sky-500/40 text-sky-900 dark:text-sky-100 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                              title={`Transfer ${col.label} Miscellaneous Income from Revenue to Other Non-Operating Income`}
                            >
                              {col.label}
                            </button>
                          ))}
                          {revActiveCols.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onTransferMiscIncome(
                                  'to_non_op',
                                  revActiveCols.map((c) => c.colKey)
                                )
                              }
                              className="px-2 py-0.5 rounded-md bg-sky-600 hover:bg-sky-700 border border-sky-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                              title="Transfer all years of Miscellaneous Income from Revenue to Other Non-Operating Income"
                            >
                              All
                            </button>
                          )}
                        </div>
                      </>
                    )}
                    {nonOpActiveCols.length > 0 && (
                      <>
                        <span className="text-th-muted" aria-hidden="true">·</span>
                        <div className="inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded-lg bg-th-surface border border-th-border-strong">
                          <span className="inline-flex items-center gap-1 text-th-text text-xs font-bold whitespace-nowrap mr-0.5">
                            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                            <span>Misc. → Revenue:</span>
                          </span>
                          {nonOpActiveCols.map((col) => (
                            <button
                              key={`toolbar-nonop-${col.colKey}`}
                              type="button"
                              onClick={() => onTransferMiscIncome('to_revenue', [col.colKey])}
                              className="px-2 py-0.5 rounded-md bg-th-subtle hover:bg-th-subtle-hover border border-th-border-strong text-th-text text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                              title={`Transfer ${col.label} Miscellaneous Income from Other Non-Operating Income back to Revenue`}
                            >
                              {col.label}
                            </button>
                          ))}
                          {nonOpActiveCols.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onTransferMiscIncome(
                                  'to_revenue',
                                  nonOpActiveCols.map((c) => c.colKey)
                                )
                              }
                              className="px-2 py-0.5 rounded-md bg-th-primary hover:bg-th-primary-hover text-th-primary-fg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                              title="Transfer all years of Miscellaneous Income from Other Non-Operating Income back to Revenue"
                            >
                              All
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </>
                );
              })()}
          </div>

          {hasAnyAuditIssue || unmatchedCount > 0 || duplicateCount > 0 ? null : auditMarkerList.length > 0 ? (
            <div className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold">
              <Check className="w-4 h-4 shrink-0" />
              <span>All statement totals tally</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Official Financial Statement Draft Document Sheet */}
      {unmatchedCount > 0 && (
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5">
          <span className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-100">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {unmatchedCount} row{unmatchedCount === 1 ? '' : 's'} from your file {unmatchedCount === 1 ? 'is' : 'are'} not in this statement yet (no account chosen).
          </span>
          <button
            type="button"
            onClick={() => onBackToAccounts(true)}
            className="min-h-[34px] px-3 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold cursor-pointer"
          >
            Choose account{unmatchedCount === 1 ? '' : 's'}
          </button>
        </div>
      )}
      {onEditAmount && (
        <p className="print:hidden text-sm text-th-muted px-1">
          Tip: click any amount on the statement to change it. Changed amounts turn yellow.
        </p>
      )}
      <div {...accountBlockHover} style={{ zoom: statementZoom }} className="bg-white text-black p-6 sm:p-12 rounded-xl border border-th-border-strong shadow-sm font-['Times_New_Roman',Times,serif] text-[12pt] leading-snug">
        {/* Document Header */}
        {/* Heading is always built from the office and year being imported, never copied from the file */}
        <div className="text-center mb-8">
          {singleOfficeHeaderLines({
            officeName: divisionName,
            statement: statementType as FinancialStatementType,
            isCondensed: isCondensed && supportsCondensedToggle,
            year: primaryDisplayYear,
            priorYear: orderedColumns[1]?.target.targetYear || getComparativeYear(primaryDisplayYear),
            showComparative: orderedColumns.length > 1,
          }).map((line) => (
            <div key={line} className="text-base font-bold">
              {line}
            </div>
          ))}
        </div>

        {/* Statement Body */}
        {statementType === 'performance' ? (
          (() => {
            const revItems = encodableItems.filter((i) => i.section === 'REVENUE');
            const expItems = encodableItems.filter((i) => i.section === 'EXPENSES');
            const trItems = encodableItems.filter((i) => i.section === 'TRANSFERS');
            const trFromItems = trItems.filter((i) => !i.group.startsWith('Less:'));
            const trToItems = trItems.filter((i) => i.group.startsWith('Less:'));
            const nonOpItems = encodableItems.filter((i) => i.section === 'NON_OPERATING');
            const lossItems = encodableItems.filter((i) => i.section === 'LOSSES');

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

            const sumSection = (items: LineItemDefinition[], colKey: string) =>
              sumItemsNet(items, reportsByColKey[colKey]);

            const sumLossAbs = (colKey: string) =>
              lossItems.reduce(
                (sum, item) => sum + Math.abs(reportsByColKey[colKey]?.values[item.id] || 0),
                0
              );

            const getNetTransfers = (colKey: string) =>
              sumSection(trFromItems, colKey) - sumSection(trToItems, colKey);

            const revMiscIds = new Set(
              revItems
                .filter(
                  (i) =>
                    i.id === 'perf-rev-misc' ||
                    i.name.trim().toLowerCase() === 'miscellaneous income'
                )
                .map((i) => i.id)
            );
            const nonOpMiscIds = new Set(
              nonOpItems
                .filter(
                  (i) =>
                    i.id === 'perf-nonop-sale-misc' ||
                    i.name.trim().toLowerCase() === 'miscellaneous income'
                )
                .map((i) => i.id)
            );
            const canTransferMisc = Boolean(
              onTransferMiscIncome && revMiscIds.size > 0 && nonOpMiscIds.size > 0
            );
            const nonOpMiscActiveCols = orderedColumns.filter(({ colKey }) =>
              nonOpItems.some(
                (i) =>
                  nonOpMiscIds.has(i.id) &&
                  Math.abs(reportsByColKey[colKey]?.values[i.id] || 0) >= 0.005
              )
            );

            const renderInlineMiscYearTransfer = (
              direction: 'to_non_op' | 'to_revenue',
              activeCols: typeof orderedColumns
            ) => {
              if (!canTransferMisc || activeCols.length === 0) return null;
              const isToNonOp = direction === 'to_non_op';
              return (
                <span className="inline-flex flex-wrap items-center gap-1 font-sans">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                      isToNonOp ? 'text-sky-900' : 'text-slate-700'
                    }`}
                  >
                    <ArrowRightLeft className="w-3 h-3 shrink-0" />
                    <span>{isToNonOp ? 'Move to Non-Op:' : 'Move to Revenue:'}</span>
                  </span>
                  {activeCols.map((col) => (
                    <button
                      key={`${direction}-${col.colKey}`}
                      type="button"
                      onClick={() => onTransferMiscIncome?.(direction, [col.colKey])}
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isToNonOp
                          ? 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'
                          : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                      }`}
                      title={
                        isToNonOp
                          ? `Transfer ${col.label} Miscellaneous Income from Revenue to Other Non-Operating Income`
                          : `Transfer ${col.label} Miscellaneous Income from Other Non-Operating Income back to Revenue`
                      }
                    >
                      {col.label}
                    </button>
                  ))}
                  {activeCols.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onTransferMiscIncome?.(
                          direction,
                          activeCols.map((c) => c.colKey)
                        )
                      }
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isToNonOp
                          ? 'bg-sky-600 hover:bg-sky-700 border-sky-700 text-white'
                          : 'bg-slate-700 hover:bg-slate-800 border-slate-800 text-white'
                      }`}
                      title={
                        isToNonOp
                          ? 'Transfer all years of Miscellaneous Income from Revenue to Other Non-Operating Income'
                          : 'Transfer all years of Miscellaneous Income from Other Non-Operating Income back to Revenue'
                      }
                    >
                      All
                    </button>
                  )}
                </span>
              );
            };

            const renderDetailedGroupWithSubgroups = (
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
              const isCondensedMiscGroup =
                isCondensed &&
                canTransferMisc &&
                groupName === 'Miscellaneous Income' &&
                items.some((i) => revMiscIds.has(i.id));
              const condensedRevMiscActiveCols = isCondensedMiscGroup
                ? orderedColumns.filter(
                    ({ colKey }) => Math.abs(sumSection(items, colKey)) >= 0.005
                  )
                : [];

              return (
                <React.Fragment key={groupName}>
                  <tr>
                    <td
                      className={`pt-2 pb-1 ${groupIndentClass} ${
                        isCondensed ? 'font-normal' : 'font-bold'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{groupName}</span>
                        {isCondensedMiscGroup &&
                          renderInlineMiscYearTransfer('to_non_op', condensedRevMiscActiveCols)}
                      </div>
                    </td>
                    {orderedColumns.map(({ colKey }) => (
                      <td
                        key={colKey}
                        className={`pt-2 pb-1 px-4 text-right tabular-nums ${
                          isCondensed ? 'font-normal' : 'font-bold'
                        }`}
                      >
                        {isCondensed || !hasRealSubgroups
                          ? formatFSNumber(sumSection(items, colKey))
                          : ''}
                      </td>
                    ))}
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
                              <td className={`pt-1.5 pb-0.5 ${subgroupIndentClass} font-semibold`}>
                                {sgName}
                              </td>
                              {orderedColumns.map(({ colKey }) => (
                                <td
                                  key={colKey}
                                  className="pt-1.5 pb-0.5 px-4 text-right font-semibold tabular-nums"
                                >
                                  {formatFSNumber(sumSection(sgItems, colKey))}
                                </td>
                              ))}
                            </tr>
                          )}
                          {visSgItems.map((item) => {
                            const canMoveToNonOp = canTransferMisc && revMiscIds.has(item.id);
                            const revItemActiveCols = canMoveToNonOp
                              ? orderedColumns.filter(
                                  ({ colKey }) =>
                                    Math.abs(reportsByColKey[colKey]?.values[item.id] || 0) >= 0.005
                                )
                              : [];
                            return (
                              <tr key={item.id} data-block={item.id}>
                                <td
                                  className={`py-0.5 align-top ${
                                    isSubheader ? leafIndentClassWithSub : leafIndentClassNoSub
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span>{nameWithIssue(item)}</span>
                                    {canMoveToNonOp &&
                                      renderInlineMiscYearTransfer('to_non_op', revItemActiveCols)}
                                  </div>
                                  {renderDraftAggNotice(item.id)}
                                </td>
                                {orderedColumns.map(({ colKey }) => (
                                  <td key={colKey} className="py-0.5 px-4 text-right tabular-nums align-top">
                                    {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                          {isSubheader && (
                            <tr>
                              <td className={`pt-1 pb-2 ${leafIndentClassWithSub} font-bold`}>
                                Total {sgName}
                              </td>
                              {orderedColumns.map(({ colKey }) => (
                                <td
                                  key={colKey}
                                  className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                                >
                                  {formatFSNumber(sumSection(sgItems, colKey))}
                                </td>
                              ))}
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
                      {orderedColumns.map(({ colKey }) => (
                        <td
                          key={colKey}
                          className="pt-1 pb-2.5 px-4 text-right font-bold tabular-nums border-t border-black"
                        >
                          {formatFSNumber(sumSection(items, colKey))}
                        </td>
                      ))}
                    </tr>
                  )}
                </React.Fragment>
              );
            };

            const hasAnyTransfers = trItems.some(isItemVisible);
            const hasAnyNonOp = nonOpItems.some(isItemVisible);
            const hasAnyLosses = lossItems.some(isItemVisible);

            if (isCondensed) {
              const condensedPerf = buildCondensedPerformanceStructure(encodableItems);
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
              const colHasNonZero = (items: LineItemDefinition[]) =>
                orderedColumns.some(
                  ({ colKey }) =>
                    Math.abs(
                      condensedPerf.sumItemsNet(items, reportsByColKey[colKey])
                    ) >= 0.005
                );
              const condensedRevMiscActiveCols = orderedColumns.filter(({ colKey }) =>
                revItems.some(
                  (i) =>
                    revMiscIds.has(i.id) &&
                    Math.abs(reportsByColKey[colKey]?.values[i.id] || 0) >= 0.005
                )
              );
              const showNetSubsidy =
                matchesSearch('Net Financial Assistance/Subsidy', condensedPerf.trItems) &&
                (!hideZeroRows ||
                  orderedColumns.some(
                    ({ colKey }) =>
                      Math.abs(
                        condensedPerf.getNetSubsidy(reportsByColKey[colKey])
                      ) >= 0.005
                  ) ||
                  hasAnyTransfers);
              const showOtherOp =
                matchesSearch('Other Operating Income', [
                  ...condensedPerf.nonOpItems,
                  ...condensedPerf.lossItems,
                ]) &&
                (!hideZeroRows ||
                  orderedColumns.some(
                    ({ colKey }) =>
                      Math.abs(
                        condensedPerf.getOtherOperatingIncome(reportsByColKey[colKey])
                      ) >= 0.005
                  ) ||
                  hasAnyNonOp ||
                  hasAnyLosses);
              const condensedColSpan = orderedColumns.length + 2;

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12pt] border-collapse">
                    <thead>
                      <tr>
                        <th className="py-1.5 pr-4 w-1/2"></th>
                        <th className="py-1.5 px-3 text-center font-bold w-16 border-b border-black">
                          Note
                        </th>
                        {orderedColumns.map(({ colKey, label }) => (
                          <th
                            key={colKey}
                            className="py-1.5 px-4 text-center font-bold border-b border-black"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr id="draft-revenue-section">
                        <td colSpan={condensedColSpan} className="pt-4 pb-1 font-bold">
                          Revenue
                        </td>
                      </tr>
                      {condensedPerf.revenueRows.map((row) => {
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (hideZeroRows && !colHasNonZero(row.items)) return null;
                        const isMiscRow = row.label === 'Miscellaneous Income';
                        return (
                          <tr key={row.key} data-block={row.key}>
                            <td className="py-0.5 pl-8">
                              <div className="flex flex-wrap items-center gap-2">
                                <span>{row.label}</span>
                                {isMiscRow &&
                                  canTransferMisc &&
                                  renderInlineMiscYearTransfer(
                                    'to_non_op',
                                    condensedRevMiscActiveCols
                                  )}
                              </div>
                            </td>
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
                                aria-label={`Note for ${row.label}`}
                                className="w-12 text-center font-bold text-black fs-note-box"
                              />
                            </td>
                            {orderedColumns.map(({ colKey }) => (
                              <td
                                key={colKey}
                                className="py-0.5 px-4 text-right tabular-nums"
                              >
                                {formatFSNumber(
                                  condensedPerf.sumItemsNet(
                                    row.items,
                                    reportsByColKey[colKey]
                                  )
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      {condensedPerf.extraRevenueRows.map((row) => {
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (!colHasNonZero(row.items)) return null;
                        return (
                          <tr key={row.key} data-block={row.key}>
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
                                aria-label={`Note for ${row.label}`}
                                className="w-12 text-center font-bold text-black fs-note-box"
                              />
                            </td>
                            {orderedColumns.map(({ colKey }) => (
                              <td
                                key={colKey}
                                className="py-0.5 px-4 text-right tabular-nums"
                              >
                                {formatFSNumber(
                                  condensedPerf.sumItemsNet(
                                    row.items,
                                    reportsByColKey[colKey]
                                  )
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      <tr
                        id="draft-total-revenue-row"
                        className={
                          pulsedAnchorId === 'draft-total-revenue-row'
                            ? 'bg-amber-200/70 transition-colors'
                            : ''
                        }
                      >
                        <td className="pt-1 pb-3 pl-8 font-bold">Total Revenue</td>
                        <td></td>
                        {orderedColumns.map(({ colKey }) => {
                          const hasFlag = Boolean(getAuditFlag(colKey, 'perf_revenue'));
                          return (
                            <td
                              key={colKey}
                              className={`pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-b border-black align-top ${
                                hasFlag ? 'bg-amber-100/80' : ''
                              }`}
                            >
                              <div>
                                {formatFSNumber(
                                  condensedPerf.getTotalRevenue(reportsByColKey[colKey])
                                )}
                              </div>
                              {renderInlineAuditBadge(colKey, ['perf_revenue'])}
                            </td>
                          );
                        })}
                      </tr>

                      <tr id="draft-expenses-section">
                        <td colSpan={condensedColSpan} className="pt-2 pb-1 font-bold">
                          Less: Current Operating Expenses
                        </td>
                      </tr>
                      {condensedPerf.expenseRows.map((row) => {
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (hideZeroRows && !colHasNonZero(row.items)) return null;
                        return (
                          <tr key={row.key} data-block={row.key}>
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
                                aria-label={`Note for ${row.label}`}
                                className="w-12 text-center font-bold text-black fs-note-box"
                              />
                            </td>
                            {orderedColumns.map(({ colKey }) => (
                              <td
                                key={colKey}
                                className="py-0.5 px-4 text-right tabular-nums"
                              >
                                {formatFSNumber(
                                  condensedPerf.sumItemsNet(
                                    row.items,
                                    reportsByColKey[colKey]
                                  )
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      {condensedPerf.extraExpenseRows.map((row) => {
                        if (!matchesSearch(row.label, row.items)) return null;
                        if (!colHasNonZero(row.items)) return null;
                        return (
                          <tr key={row.key} data-block={row.key}>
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
                                aria-label={`Note for ${row.label}`}
                                className="w-12 text-center font-bold text-black fs-note-box"
                              />
                            </td>
                            {orderedColumns.map(({ colKey }) => (
                              <td
                                key={colKey}
                                className="py-0.5 px-4 text-right tabular-nums"
                              >
                                {formatFSNumber(
                                  condensedPerf.sumItemsNet(
                                    row.items,
                                    reportsByColKey[colKey]
                                  )
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      <tr
                        id="draft-total-expenses-row"
                        className={
                          pulsedAnchorId === 'draft-total-expenses-row'
                            ? 'bg-amber-200/70 transition-colors'
                            : ''
                        }
                      >
                        <td className="pt-1 pb-3 pl-8 font-bold">
                          Total Current Operating Expenses
                        </td>
                        <td></td>
                        {orderedColumns.map(({ colKey }) => {
                          const hasFlag = Boolean(getAuditFlag(colKey, 'perf_expenses'));
                          return (
                            <td
                              key={colKey}
                              className={`pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-b border-black align-top ${
                                hasFlag ? 'bg-amber-100/80' : ''
                              }`}
                            >
                              <div>
                                {formatFSNumber(
                                  condensedPerf.getTotalExpenses(reportsByColKey[colKey])
                                )}
                              </div>
                              {renderInlineAuditBadge(colKey, ['perf_expenses'])}
                            </td>
                          );
                        })}
                      </tr>

                      <tr id="draft-surplus-section">
                        <td className="pt-2 pb-3 font-bold">
                          Surplus/(Deficit) from Current Operations
                        </td>
                        <td></td>
                        {orderedColumns.map(({ colKey }) => (
                          <td
                            key={colKey}
                            className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-b border-black"
                          >
                            {formatFSNumber(
                              condensedPerf.getOperatingSurplus(reportsByColKey[colKey])
                            )}
                          </td>
                        ))}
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
                              aria-label="Note for Net Financial Assistance/Subsidy"
                              className="w-12 text-center font-bold text-black fs-note-box"
                            />
                          </td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums"
                            >
                              {formatFSNumber(
                                condensedPerf.getNetSubsidy(reportsByColKey[colKey])
                              )}
                            </td>
                          ))}
                        </tr>
                      )}

                      {showOtherOp && (
                        <tr>
                          <td className="py-0.5 pb-3 pl-8">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>Other Operating Income</span>
                              {renderInlineMiscYearTransfer(
                                'to_revenue',
                                nonOpMiscActiveCols
                              )}
                            </div>
                          </td>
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
                              aria-label="Note for Other Operating Income"
                              className="w-12 text-center font-bold text-black fs-note-box"
                            />
                          </td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="py-0.5 pb-3 px-4 text-right font-bold tabular-nums"
                            >
                              {formatFSNumber(
                                condensedPerf.getOtherOperatingIncome(
                                  reportsByColKey[colKey]
                                )
                              )}
                            </td>
                          ))}
                        </tr>
                      )}

                      <tr
                        id="draft-total-surplus-row"
                        className={
                          pulsedAnchorId === 'draft-total-surplus-row'
                            ? 'bg-amber-200/70 transition-colors'
                            : ''
                        }
                      >
                        <td className="pt-3 pb-3 font-bold">
                          Surplus/(Deficit) for the period
                        </td>
                        <td></td>
                        {orderedColumns.map(({ colKey }) => {
                          const hasFlag = Boolean(getAuditFlag(colKey, 'perf_surplus'));
                          return (
                            <td
                              key={colKey}
                              className={`pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double align-top ${
                                hasFlag ? 'bg-amber-100/80' : ''
                              }`}
                            >
                              <div>
                                {formatFSNumber(
                                  condensedPerf.getNetSurplus(reportsByColKey[colKey])
                                )}
                              </div>
                              {renderInlineAuditBadge(colKey, ['perf_surplus'])}
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            }

            return (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr>
                      <th className="py-1.5 pr-4 text-left font-bold uppercase w-3/5 text-sm">
                        Account Title
                      </th>
                      {orderedColumns.map(({ colKey, label }) => (
                        <th
                          key={colKey}
                          className="py-1.5 px-4 text-center font-bold text-sm border-b border-black"
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {/* REVENUE */}
                    <tr id="draft-revenue-section">
                      <td colSpan={detailedColSpan} className="pt-4 pb-1 font-bold uppercase">
                        Revenue
                      </td>
                    </tr>
                    {revGroups.map(([groupName, items]) => {
                      const visibleGroupItems = items.filter(isItemVisible);
                      if (hideZeroRows && visibleGroupItems.length === 0) return null;
                      return renderDetailedGroupWithSubgroups(
                        groupName,
                        items,
                        'pl-6',
                        'pl-12',
                        'pl-12',
                        'pl-18',
                        groupName === 'Miscellaneous Income' || groupName === 'Gains'
                      );
                    })}
                    <tr
                      id="draft-total-revenue-row"
                      className={
                        pulsedAnchorId === 'draft-total-revenue-row'
                          ? 'bg-amber-200/70 transition-colors'
                          : ''
                      }
                    >
                      <td className="pt-2 pb-3 pl-4 font-bold">Total Revenue</td>
                      {orderedColumns.map(({ colKey }) => {
                        const hasFlag = Boolean(getAuditFlag(colKey, 'perf_revenue'));
                        return (
                          <td
                            key={colKey}
                            className={`pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black align-top ${
                              hasFlag ? 'bg-amber-100/80' : ''
                            }`}
                          >
                            <div>{formatFSNumber(sumSection(revItems, colKey))}</div>
                            {renderInlineAuditBadge(colKey, ['perf_revenue'])}
                          </td>
                        );
                      })}
                    </tr>

                    {/* CURRENT OPERATING EXPENSES */}
                    <tr id="draft-expenses-section">
                      <td colSpan={detailedColSpan} className="pt-3 pb-1 font-bold uppercase">
                        Less: Current Operating Expenses
                      </td>
                    </tr>
                    {expGroups.map(([groupName, items]) => {
                      const visibleGroupItems = items.filter(isItemVisible);
                      if (hideZeroRows && visibleGroupItems.length === 0) return null;
                      return renderDetailedGroupWithSubgroups(
                        groupName,
                        items,
                        'pl-6',
                        'pl-12',
                        'pl-12',
                        'pl-18',
                        true
                      );
                    })}
                    <tr
                      id="draft-total-expenses-row"
                      className={
                        pulsedAnchorId === 'draft-total-expenses-row'
                          ? 'bg-amber-200/70 transition-colors'
                          : ''
                      }
                    >
                      <td className="pt-2 pb-3 pl-4 font-bold">Current Operating Expenses</td>
                      {orderedColumns.map(({ colKey }) => {
                        const hasFlag = Boolean(getAuditFlag(colKey, 'perf_expenses'));
                        return (
                          <td
                            key={colKey}
                            className={`pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black align-top ${
                              hasFlag ? 'bg-amber-100/80' : ''
                            }`}
                          >
                            <div>{formatFSNumber(sumSection(expItems, colKey))}</div>
                            {renderInlineAuditBadge(colKey, ['perf_expenses'])}
                          </td>
                        );
                      })}
                    </tr>

                    {/* SURPLUS / (DEFICIT) FROM CURRENT OPERATIONS */}
                    <tr id="draft-surplus-section">
                      <td className="pt-2 pb-3 font-bold">Surplus/(Deficit) from Current Operations</td>
                      {orderedColumns.map(({ colKey }) => {
                        const opsSurplus =
                          sumSection(revItems, colKey) - sumSection(expItems, colKey);
                        return (
                          <td
                            key={colKey}
                            className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black"
                          >
                            {formatFSNumber(opsSurplus)}
                          </td>
                        );
                      })}
                    </tr>

                    {/* TRANSFERS, ASSISTANCE AND SUBSIDY */}
                    {hasAnyTransfers && (
                      <>
                        {trFromItems.some(isItemVisible) && (
                          <>
                            <tr>
                              <td className="pt-2 pb-1 pl-6 font-bold">
                                Financial Assistance/Subsidy from NGAs, LGUs, GOCCs
                              </td>
                              {orderedColumns.map(({ colKey }) => (
                                <td key={colKey} className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                                  {formatFSNumber(sumSection(trFromItems, colKey))}
                                </td>
                              ))}
                            </tr>
                            {!isCondensed &&
                              trFromItems.filter(isItemVisible).map((item) => (
                                <tr key={item.id} data-block={item.id}>
                                  <td className="py-0.5 pl-12">{nameWithIssue(item)}</td>
                                  {orderedColumns.map(({ colKey }) => (
                                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                      {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            <tr>
                              <td className="pt-1 pb-2 pl-12 font-bold">
                                Total Financial Assistance/Subsidy from NGAs, LGUs, GOCCs
                              </td>
                              {orderedColumns.map(({ colKey }) => (
                                <td
                                  key={colKey}
                                  className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                                >
                                  {formatFSNumber(sumSection(trFromItems, colKey))}
                                </td>
                              ))}
                            </tr>
                          </>
                        )}

                        {trToItems.some(isItemVisible) && (
                          <>
                            <tr>
                              <td className="pt-2 pb-1 pl-6 font-bold">
                                Less: Financial Assistance/Subsidy to NGAs, LGUs, GOCCs
                              </td>
                              {orderedColumns.map(({ colKey }) => (
                                <td key={colKey} className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                                  {formatFSNumber(sumSection(trToItems, colKey))}
                                </td>
                              ))}
                            </tr>
                            {!isCondensed &&
                              trToItems.filter(isItemVisible).map((item) => (
                                <tr key={item.id} data-block={item.id}>
                                  <td className="py-0.5 pl-12">{nameWithIssue(item)}</td>
                                  {orderedColumns.map(({ colKey }) => (
                                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                      {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            <tr>
                              <td className="pt-1 pb-2 pl-12 font-bold">
                                Total Financial Assistance/Subsidy to NGAs, LGUs, GOCCs
                              </td>
                              {orderedColumns.map(({ colKey }) => (
                                <td
                                  key={colKey}
                                  className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                                >
                                  {formatFSNumber(sumSection(trToItems, colKey))}
                                </td>
                              ))}
                            </tr>
                          </>
                        )}

                        <tr>
                          <td className="pt-1.5 pb-3 pl-6 font-bold">
                            Net Financial Assistance/Subsidy
                          </td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1.5 pb-3 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(getNetTransfers(colKey))}
                            </td>
                          ))}
                        </tr>
                      </>
                    )}

                    {/* OTHER NON-OPERATING INCOME */}
                    {hasAnyNonOp && (
                      <>
                        <tr>
                          <td className="pt-2 pb-1 pl-6 font-bold">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>Other Non-Operating Income</span>
                              {isCondensed &&
                                renderInlineMiscYearTransfer('to_revenue', nonOpMiscActiveCols)}
                            </div>
                          </td>
                          {orderedColumns.map(({ colKey }) => (
                            <td key={colKey} className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                              {isCondensed ? formatFSNumber(sumSection(nonOpItems, colKey)) : ''}
                            </td>
                          ))}
                        </tr>
                        {!isCondensed &&
                          nonOpSubgroups.map(([sgName, sgItems]) => {
                            const visSg = sgItems.filter(isItemVisible);
                            if (hideZeroRows && visSg.length === 0) return null;
                            return (
                              <React.Fragment key={`nonop-${sgName}`}>
                                <tr>
                                  <td className="pt-1 pb-0.5 pl-12 font-semibold">{sgName}</td>
                                  {orderedColumns.map(({ colKey }) => (
                                    <td
                                      key={colKey}
                                      className="pt-1 pb-0.5 px-4 text-right font-semibold tabular-nums"
                                    >
                                      {formatFSNumber(sumSection(sgItems, colKey))}
                                    </td>
                                  ))}
                                </tr>
                                {visSg.map((item) => {
                                  const canMoveToRev = canTransferMisc && nonOpMiscIds.has(item.id);
                                  const nonOpItemActiveCols = canMoveToRev
                                    ? orderedColumns.filter(
                                        ({ colKey }) =>
                                          Math.abs(reportsByColKey[colKey]?.values[item.id] || 0) >=
                                          0.005
                                      )
                                    : [];
                                  return (
                                    <tr key={item.id} data-block={item.id}>
                                      <td className="py-0.5 pl-18 align-top">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span>{nameWithIssue(item)}</span>
                                          {canMoveToRev &&
                                            renderInlineMiscYearTransfer(
                                              'to_revenue',
                                              nonOpItemActiveCols
                                            )}
                                        </div>
                                        {renderDraftAggNotice(item.id)}
                                      </td>
                                      {orderedColumns.map(({ colKey }) => (
                                        <td key={colKey} className="py-0.5 px-4 text-right tabular-nums align-top">
                                          {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                        </td>
                                      ))}
                                    </tr>
                                  );
                                })}
                                <tr>
                                  <td className="pt-1 pb-2 pl-18 font-bold">Total {sgName}</td>
                                  {orderedColumns.map(({ colKey }) => (
                                    <td
                                      key={colKey}
                                      className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                                    >
                                      {formatFSNumber(sumSection(sgItems, colKey))}
                                    </td>
                                  ))}
                                </tr>
                              </React.Fragment>
                            );
                          })}
                        <tr>
                          <td className="pt-1 pb-2.5 pl-6 font-bold">Total Non-Operating Income</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1 pb-2.5 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(sumSection(nonOpItems, colKey))}
                            </td>
                          ))}
                        </tr>
                      </>
                    )}

                    {/* LOSSES */}
                    {hasAnyLosses && (
                      <>
                        {lossItems.filter(isItemVisible).map((item) => (
                          <tr key={item.id} data-block={item.id}>
                            <td className="pt-1.5 pb-0.5 pl-6 font-bold">{nameWithIssue(item)}</td>
                            {orderedColumns.map(({ colKey }) => {
                              const v = reportsByColKey[colKey]?.values[item.id] || 0;
                              return (
                                <td key={colKey} className="pt-1.5 pb-0.5 px-4 text-right font-bold tabular-nums">
                                  {v ? formatFSNumber(-Math.abs(v)) : '-'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        <tr>
                          <td className="pt-0.5 pb-3 pl-12">Total Losses</td>
                          {orderedColumns.map(({ colKey }) => {
                            const lossAbs = sumLossAbs(colKey);
                            return (
                              <td key={colKey} className="pt-0.5 pb-3 px-4 text-right tabular-nums">
                                {lossAbs ? formatFSNumber(-lossAbs) : '-'}
                              </td>
                            );
                          })}
                        </tr>
                      </>
                    )}

                    {/* SURPLUS / (DEFICIT) FOR THE PERIOD */}
                    <tr
                      id="draft-total-surplus-row"
                      className={
                        pulsedAnchorId === 'draft-total-surplus-row'
                          ? 'bg-amber-200/70 transition-colors'
                          : ''
                      }
                    >
                      <td className="pt-3 pb-3 font-bold uppercase">
                        Surplus/(Deficit) for the Period
                      </td>
                      {orderedColumns.map(({ colKey }) => {
                        const netSurplus =
                          sumSection(revItems, colKey) -
                          sumSection(expItems, colKey) +
                          getNetTransfers(colKey) +
                          sumSection(nonOpItems, colKey) -
                          sumLossAbs(colKey);
                        const hasFlag = Boolean(getAuditFlag(colKey, 'perf_surplus'));
                        return (
                          <td
                            key={colKey}
                            className={`pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double align-top ${
                              hasFlag ? 'bg-amber-100/80' : ''
                            }`}
                          >
                            <div>{formatFSNumber(netSurplus)}</div>
                            {renderInlineAuditBadge(colKey, ['perf_surplus'])}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()
        ) : statementType === 'cash_flows' ? (
          (() => {
            const condensedCf = isCondensed
              ? buildCondensedCashFlowsStructure(encodableItems)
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
                  const hasNonZero = orderedColumns.some(
                    ({ colKey }) =>
                      Math.abs(condensedCf!.sumItemsNet(row.items, reportsByColKey[colKey])) >=
                      0.005
                  );
                  if ((hideZeroRows || forceNonZeroOnlyExtras) && !hasNonZero) return null;
                  return (
                    <tr key={row.key} data-block={row.key}>
                      <td className="py-0.5 pl-12">{row.label}</td>
                      {orderedColumns.map(({ colKey }) => (
                        <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                          {formatFSNumber(
                            condensedCf!.sumItemsNet(row.items, reportsByColKey[colKey])
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
                {extraRows.map((row) => {
                  if (!matchesCondensedSearch(row.label, row.items)) return null;
                  const hasNonZero = orderedColumns.some(
                    ({ colKey }) =>
                      Math.abs(condensedCf!.sumItemsNet(row.items, reportsByColKey[colKey])) >=
                      0.005
                  );
                  if (!hasNonZero) return null;
                  return (
                    <tr key={row.key} data-block={row.key}>
                      <td className="py-0.5 pl-12">{row.label}</td>
                      {orderedColumns.map(({ colKey }) => (
                        <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                          {formatFSNumber(
                            condensedCf!.sumItemsNet(row.items, reportsByColKey[colKey])
                          )}
                        </td>
                      ))}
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
              const sectionItems = encodableItems.filter((i) => i.section === sectionKey);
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
                    <td colSpan={detailedColSpan} className="pt-4 pb-1 font-bold">
                      {title}
                    </td>
                  </tr>

                  {/* Cash Inflows */}
                  <tr data-cf-sub="">
                    <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                      Cash Inflows
                    </td>
                  </tr>
                  {groupItems(inflowItems).map(([grp, grpItems]) => {
                    const vis = grpItems.filter(isItemVisible);
                    if (hideZeroRows && vis.length === 0) return null;
                    if (grp === 'Financing Cash Inflows') {
                      return (
                        <React.Fragment key={`${sectionKey}-in-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-block={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12">{nameWithIssue(item)}</td>
                              {orderedColumns.map(({ colKey }) => (
                                <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                  {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    if (isDirectLeafGroup(grp, grpItems)) {
                      return (
                        <React.Fragment key={`${sectionKey}-in-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-block={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12">{nameWithIssue(item)}</td>
                              {orderedColumns.map(({ colKey }) => (
                                <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                  {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    return (
                      <React.Fragment key={`${sectionKey}-in-${grp}`}>
                        <tr data-cf-gap="">
                          <td className="pt-1.5 pb-0.5 pl-12">{grp}</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1.5 pb-0.5 px-4 text-right tabular-nums"
                            >
                              {formatFSNumber(sumItemsNet(grpItems, reportsByColKey[colKey]))}
                            </td>
                          ))}
                        </tr>
                        {vis.map((item) => (
                          <tr key={item.id} data-block={item.id}>
                            <td className="py-0.5 pl-20">{nameWithIssue(item)}</td>
                            {orderedColumns.map(({ colKey }) => (
                              <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                  <tr>
                    <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                    {orderedColumns.map(({ colKey }) => (
                      <td
                        key={colKey}
                        className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                      >
                        {formatFSNumber(getInflowTotal(cashFlowsSummaryByColKey[colKey]))}
                      </td>
                    ))}
                  </tr>

                  {/* Cash Outflows */}
                  <tr data-cf-sub="">
                    <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                      Cash Outflows
                    </td>
                  </tr>
                  {groupItems(outflowItems).map(([grp, grpItems]) => {
                    const vis = grpItems.filter(isItemVisible);
                    if (hideZeroRows && vis.length === 0) return null;
                    if (grp === 'Financing Cash Outflows') {
                      return (
                        <React.Fragment key={`${sectionKey}-out-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-block={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12">{nameWithIssue(item)}</td>
                              {orderedColumns.map(({ colKey }) => (
                                <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                  {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    if (isDirectLeafGroup(grp, grpItems)) {
                      return (
                        <React.Fragment key={`${sectionKey}-out-${grp}`}>
                          {vis.map((item, ii) => (
                            <tr key={item.id} data-block={item.id} data-cf-gap={ii === 0 ? '' : undefined}>
                              <td className="py-0.5 pl-12">{nameWithIssue(item)}</td>
                              {orderedColumns.map(({ colKey }) => (
                                <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                  {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    }
                    return (
                      <React.Fragment key={`${sectionKey}-out-${grp}`}>
                        <tr data-cf-gap="">
                          <td className="pt-1.5 pb-0.5 pl-12">{grp}</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1.5 pb-0.5 px-4 text-right tabular-nums"
                            >
                              {formatFSNumber(sumItemsNet(grpItems, reportsByColKey[colKey]))}
                            </td>
                          ))}
                        </tr>
                        {vis.map((item) => (
                          <tr key={item.id} data-block={item.id}>
                            <td className="py-0.5 pl-20">{nameWithIssue(item)}</td>
                            {orderedColumns.map(({ colKey }) => (
                              <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                {amountCell(item, colKey, reportsByColKey[colKey]?.values[item.id] || 0)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                  <tr>
                    <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                    {orderedColumns.map(({ colKey }) => (
                      <td
                        key={colKey}
                        className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                      >
                        {formatFSNumber(getOutflowTotal(cashFlowsSummaryByColKey[colKey]))}
                      </td>
                    ))}
                  </tr>

                  {/* Net Activity */}
                  <tr>
                    <td className="pt-2 pb-3 pl-4 font-bold">{netLabel}</td>
                    {orderedColumns.map(({ colKey }) => (
                      <td
                        key={colKey}
                        className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black"
                      >
                        {formatFSNumber(getNet(cashFlowsSummaryByColKey[colKey]))}
                      </td>
                    ))}
                  </tr>
                </React.Fragment>
              );
            };

            const hasAnyFx = orderedColumns.some(
              ({ colKey }) => Math.abs(cashFlowsSummaryByColKey[colKey]?.fxEffects || 0) >= 0.005
            );

            return (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12pt] border-collapse">
                  <thead>
                    <tr>
                      <th className="py-1.5 pr-4 text-left font-bold w-3/5">
                        {isCondensed ? '' : <span className="uppercase text-sm">Cash Flow Activity</span>}
                      </th>
                      {orderedColumns.map(({ colKey, label }) => (
                        <th
                          key={colKey}
                          className="py-1.5 px-4 text-center font-bold border-b border-black"
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {isCondensed && condensedCf ? (
                      <>
                        {/* Operating Activities (Annex CC) */}
                        <tr id="draft-cf-operating">
                          <td colSpan={detailedColSpan} className="pt-4 pb-1 font-bold">
                            Cash Flows From Operating Activities
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Inflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.operatingInflowRows,
                          condensedCf.extraOperatingInflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].operatingInflows)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Outflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.operatingOutflowRows,
                          condensedCf.extraOperatingOutflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].operatingOutflows)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="pt-2 pb-3 font-bold">
                            Net Cash Provided by (Used in) Operating Activities
                          </td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].netOperating)}
                            </td>
                          ))}
                        </tr>

                        {/* Investing Activities (Annex CC) */}
                        <tr id="draft-cf-investing">
                          <td colSpan={detailedColSpan} className="pt-4 pb-1 font-bold">
                            Cash Flows from Investing Activities
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Inflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.investingInflowRows,
                          condensedCf.extraInvestingInflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].investingInflows)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Outflows
                          </td>
                        </tr>
                        {renderCondensedCfRows(
                          condensedCf.investingOutflowRows,
                          condensedCf.extraInvestingOutflowRows
                        )}
                        <tr>
                          <td className="pt-1.5 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1.5 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].investingOutflows)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="pt-2 pb-3 font-bold">
                            Net Cash Provided by (Used in) Investing Activities
                          </td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].netInvesting)}
                            </td>
                          ))}
                        </tr>

                        {/* Financing Activities (Annex CC) */}
                        <tr id="draft-cf-financing">
                          <td colSpan={detailedColSpan} className="pt-4 pb-1 font-bold">
                            Cash Flows from Financing Activities
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Inflows
                          </td>
                        </tr>
                        {renderCondensedCfRows([], condensedCf.financingInflowRows, true)}
                        <tr>
                          <td className="pt-1 pb-2 pl-6 font-bold">Total Cash Inflows</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].financingInflows)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td colSpan={detailedColSpan} className="pt-1 pb-0.5 pl-6 font-bold">
                            Cash Outflows
                          </td>
                        </tr>
                        {renderCondensedCfRows([], condensedCf.financingOutflowRows, true)}
                        <tr>
                          <td className="pt-1 pb-2 pl-6 font-bold">Total Cash Outflows</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].financingOutflows)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="pt-2 pb-3 font-bold">
                            Cash Provided by (Used in) Financing Activities
                          </td>
                          {orderedColumns.map(({ colKey }) => (
                            <td
                              key={colKey}
                              className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black"
                            >
                              {formatFSNumber(cashFlowsSummaryByColKey[colKey].netFinancing)}
                            </td>
                          ))}
                        </tr>
                      </>
                    ) : (
                      <>
                        {renderCashFlowActivity(
                          'draft-cf-operating',
                          'Cash Flows from Operating Activities',
                          'CASH_OPERATING',
                          'Net Cash Provided by (Used in) Operating Activities',
                          (s) => s.netOperating,
                          (s) => s.operatingInflows,
                          (s) => s.operatingOutflows
                        )}
                        {renderCashFlowActivity(
                          'draft-cf-investing',
                          'Cash Flows from Investing Activities',
                          'CASH_INVESTING',
                          'Net Cash Provided by (Used in) Investing Activities',
                          (s) => s.netInvesting,
                          (s) => s.investingInflows,
                          (s) => s.investingOutflows
                        )}
                        {renderCashFlowActivity(
                          'draft-cf-financing',
                          'Cash Flows from Financing Activities',
                          'CASH_FINANCING',
                          'Net Cash Provided by (Used in) Financing Activities',
                          (s) => s.netFinancing,
                          (s) => s.financingInflows,
                          (s) => s.financingOutflows
                        )}
                      </>
                    )}

                    {/* Reconciliation */}
                    <tr
                      id="draft-cf-reconciliation"
                      className={
                        pulsedAnchorId === 'draft-cf-reconciliation'
                          ? 'bg-amber-200/70 transition-colors'
                          : ''
                      }
                    >
                      <td className="pt-4 pb-1 font-bold">
                        {isCondensed
                          ? 'Increase(Decrease) in Cash and Cash Equivalents'
                          : 'Increase/(Decrease) in Cash and Cash Equivalents'}
                      </td>
                      {orderedColumns.map(({ colKey }) => {
                        const hasFlag = Boolean(getAuditFlag(colKey, 'cf_net_change'));
                        return (
                          <td
                            key={colKey}
                            className={`pt-4 pb-1 px-4 text-right font-bold tabular-nums border-t border-black align-top ${
                              hasFlag ? 'bg-amber-100/80' : ''
                            }`}
                          >
                            <div>{formatFSNumber(cashFlowsSummaryByColKey[colKey].netIncreaseDecrease)}</div>
                            {renderInlineAuditBadge(colKey, ['cf_net_change'])}
                          </td>
                        );
                      })}
                    </tr>
                    {(hasAnyFx || !hideZeroRows) && (
                      <tr>
                        <td className="py-1 pl-6">
                          Effects of Exchange Rate Changes on Cash and Cash Equivalents
                        </td>
                        {orderedColumns.map(({ colKey }) => (
                          <td key={colKey} className="py-1 px-4 text-right tabular-nums">
                            {formatFSNumber(cashFlowsSummaryByColKey[colKey].fxEffects)}
                          </td>
                        ))}
                      </tr>
                    )}
                    <tr>
                      <td className="py-1 font-bold">Cash and Cash Equivalents, January 1</td>
                      {orderedColumns.map(({ target, colKey }) => {
                        const jan1Val = cashFlowsSummaryByColKey[colKey].january1Cash;
                        const canEncode2024 =
                          target.targetYear === '2024' && Boolean(onUpdateBegCash2024);

                        return (
                          <td key={colKey} className="py-1 px-4 text-right font-bold tabular-nums">
                            {canEncode2024 && isEditingJan1_2024 ? (
                              <div className="inline-flex items-center justify-end gap-1 no-print font-sans">
                                <input
                                  type="text"
                                  value={jan1_2024Input}
                                  onChange={(e) => setJan1_2024Input(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      onUpdateBegCash2024?.(parseNumberInput(jan1_2024Input));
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
                                    onUpdateBegCash2024?.(parseNumberInput(jan1_2024Input));
                                    setIsEditingJan1_2024(false);
                                  }}
                                  title="Apply Jan 1, 2024 Beginning Cash"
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
                            ) : (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <span>{formatFSNumber(jan1Val)}</span>
                                {canEncode2024 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setJan1_2024Input(jan1Val !== 0 ? String(jan1Val) : '');
                                      setIsEditingJan1_2024(true);
                                    }}
                                    title={
                                      jan1Val === 0
                                        ? 'Encode FY 2024 Beginning Cash (Jan 1)'
                                        : 'Edit FY 2024 Beginning Cash (Jan 1)'
                                    }
                                    className="no-print font-sans inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-bold rounded border border-sky-400/70 bg-sky-50 hover:bg-sky-100 text-sky-800 cursor-pointer transition-colors"
                                  >
                                    <Pencil className="w-2.5 h-2.5" />
                                    <span>{jan1Val === 0 ? 'Encode' : 'Edit'}</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td className="pt-1.5 pb-3 font-bold uppercase">
                        Cash and Cash Equivalents, December 31
                      </td>
                      {orderedColumns.map(({ colKey }) => (
                        <td
                          key={colKey}
                          className="pt-1.5 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double"
                        >
                          {formatFSNumber(cashFlowsSummaryByColKey[colKey].december31Cash)}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()
        ) : statementType === 'net_assets' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr>
                  <th className="py-1.5 pr-4 text-left font-bold uppercase w-3/5 text-sm">
                    Particulars
                  </th>
                  {orderedColumns.map(({ colKey, label }) => (
                    <th
                      key={colKey}
                      className="py-1.5 px-4 text-center font-bold text-sm border-b border-black"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr id="draft-na-beginning">
                  <td className="pt-4 pb-1 font-bold">Balance at January 1</td>
                  {orderedColumns.map(({ target, colKey }) => {
                    const jan1Val = netAssetsSummaryByColKey[colKey].january1Balance;
                    const canEncode2024 =
                      target.targetYear === '2024' && Boolean(onUpdateBegNetAssets2024);

                    return (
                      <td key={colKey} className="pt-4 pb-1 px-4 text-right font-bold tabular-nums">
                        {canEncode2024 && isEditingNaJan1_2024 ? (
                          <div className="inline-flex items-center justify-end gap-1 no-print font-sans">
                            <input
                              type="text"
                              value={naJan1_2024Input}
                              onChange={(e) => setNaJan1_2024Input(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  onUpdateBegNetAssets2024?.(parseNumberInput(naJan1_2024Input));
                                  setIsEditingNaJan1_2024(false);
                                } else if (e.key === 'Escape') {
                                  setIsEditingNaJan1_2024(false);
                                }
                              }}
                              placeholder="0.00"
                              autoFocus
                              className="w-32 px-2 py-0.5 text-right text-sm font-mono font-bold bg-white text-black border border-sky-500 rounded focus:outline-none focus:ring-2 focus:ring-sky-400"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateBegNetAssets2024?.(parseNumberInput(naJan1_2024Input));
                                setIsEditingNaJan1_2024(false);
                              }}
                              title="Apply Jan 1, 2024 Beginning Balance"
                              className="p-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsEditingNaJan1_2024(false)}
                              title="Cancel"
                              className="p-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <span>{formatFSNumber(jan1Val)}</span>
                            {canEncode2024 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNaJan1_2024Input(jan1Val !== 0 ? String(jan1Val) : '');
                                  setIsEditingNaJan1_2024(true);
                                }}
                                title={
                                  jan1Val === 0
                                    ? 'Encode FY 2024 Beginning Balance (Jan 1)'
                                    : 'Edit FY 2024 Beginning Balance (Jan 1)'
                                }
                                className="no-print font-sans inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-bold rounded border border-sky-400/70 bg-sky-50 hover:bg-sky-100 text-sky-800 cursor-pointer transition-colors"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                                <span>{jan1Val === 0 ? 'Encode' : 'Edit'}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td colSpan={detailedColSpan} className="pt-2 pb-1 pl-6 font-bold">
                    Add/(Deduct):
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Changes in Accounting Policy</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                      {naCell({ id: 'na-adj-accounting-policy', name: 'Changes in Accounting Policy' }, colKey, netAssetsSummaryByColKey[colKey].changesInAccountingPolicy)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Prior period errors</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                      {naCell({ id: 'na-adj-prior-period-errors', name: 'Prior period errors' }, colKey, netAssetsSummaryByColKey[colKey].priorPeriodErrors)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Other Adjustments</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                      {naCell({ id: 'na-adj-other-adjustments', name: 'Other Adjustments' }, colKey, netAssetsSummaryByColKey[colKey].otherAdjustments)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="pt-2 pb-3 font-bold">Restated Balance</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td
                      key={colKey}
                      className="pt-2 pb-3 px-4 text-right font-bold tabular-nums border-t border-black"
                    >
                      {formatFSNumber(netAssetsSummaryByColKey[colKey].restatedBalance)}
                    </td>
                  ))}
                </tr>

                <tr id="draft-na-changes">
                  <td colSpan={detailedColSpan} className="pt-2 pb-0.5 font-bold">
                    Add/(Deduct):
                  </td>
                </tr>
                <tr>
                  <td colSpan={detailedColSpan} className="pt-0.5 pb-1 font-bold">
                    Changes in Net Assets/Equity for the Calendar Year
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Surplus/(Deficit) for the Period</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                      {naCell({ id: 'na-cy-surplus-deficit', name: 'Surplus/(Deficit) for the Period' }, colKey, netAssetsSummaryByColKey[colKey].surplusDeficitForPeriod)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">
                    Adjustment of net revenue recognized directly in net assets/equity
                  </td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                      {naCell({ id: 'na-cy-net-revenue-adj', name: 'Adjustment of net revenue recognized directly in net assets/equity' },
                        colKey,
                        netAssetsSummaryByColKey[colKey].netRevenueAdjustment)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-0.5 pl-12">Others</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                      {naCell({ id: 'na-cy-others', name: 'Others' }, colKey, netAssetsSummaryByColKey[colKey].others)}
                    </td>
                  ))}
                </tr>

                <tr id="draft-na-ending">
                  <td className="pt-3 pb-3 font-bold uppercase">Balance at December 31</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td
                      key={colKey}
                      className="pt-3 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double"
                    >
                      {formatFSNumber(netAssetsSummaryByColKey[colKey].december31Balance)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        ) : isCondensed ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12pt] border-collapse">
              <thead>
                <tr>
                  <th className="py-1.5 pr-4 w-1/2"></th>
                  <th className="py-1.5 px-3 text-center font-bold w-16">Note</th>
                  {orderedColumns.map(({ colKey, label }) => (
                    <th key={colKey} className="py-1.5 px-4 text-center font-bold border-b border-black">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr id="draft-assets-section">
                  <td colSpan={condensedColSpan} className="pt-3 pb-1 font-bold uppercase">
                    ASSETS
                  </td>
                </tr>
                <tr>
                  <td colSpan={condensedColSpan} className="pb-1 font-bold">
                    Current Assets
                  </td>
                </tr>
                {sectionsHierarchy['Current Assets'] &&
                  Object.entries(sectionsHierarchy['Current Assets']).map(([groupName, subgroups]) => {
                    if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                    return (
                      <tr key={groupName}>
                        <td className="py-0.5 pl-8">{groupName}</td>
                        <td className="py-0.5 px-1 text-center font-bold align-top">
                          <input
                            type="text"
                            value={condensedNotes[groupName] ?? ''}
                            onChange={(e) => handleNoteChange(groupName, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            placeholder="✎"
                            title="Click to type a note, for example 6 or 6a"
                            aria-label={`Note for ${groupName}`}
                            className="w-12 text-center font-bold text-black fs-note-box"
                          />
                        </td>
                        {orderedColumns.map(({ colKey }) => (
                          <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                            {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                <tr>
                  <td className="pt-1 pb-3 pl-8 font-bold">Total Current Assets</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                      {formatFSNumber(reportsByColKey[colKey].totalCurrentAssets)}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td colSpan={condensedColSpan} className="pt-2 pb-1 font-bold">
                    Non-Current Assets
                  </td>
                </tr>
                {sectionsHierarchy['Non-Current Assets'] &&
                  Object.entries(sectionsHierarchy['Non-Current Assets']).map(([groupName, subgroups]) => {
                    if (hideZeroRows && !isGroupVisible(subgroups)) return null;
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
                            value={condensedNotes[groupName] ?? ''}
                            onChange={(e) => handleNoteChange(groupName, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            placeholder="✎"
                            title="Click to type a note, for example 6 or 6a"
                            aria-label={`Note for ${groupName}`}
                            className="w-12 text-center font-bold text-black fs-note-box"
                          />
                        </td>
                        {orderedColumns.map(({ colKey }) => (
                          <td key={colKey} className="py-0.5 px-4 text-right tabular-nums align-top">
                            {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                <tr>
                  <td className="pt-1 pb-1 pl-8 font-bold">Total Non-Current Assets</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-1 pb-1 px-4 text-right font-bold tabular-nums border-t border-black">
                      {formatFSNumber(reportsByColKey[colKey].totalNonCurrentAssets)}
                    </td>
                  ))}
                </tr>
                <tr
                  id="draft-total-assets-row"
                  className={
                    pulsedAnchorId === 'draft-total-assets-row'
                      ? 'bg-amber-200/70 transition-colors'
                      : ''
                  }
                >
                  <td className="pt-1 pb-4 font-bold uppercase">TOTAL ASSETS</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => {
                    const hasFlag = Boolean(
                      getAuditFlag(colKey, 'position_assets') ||
                        getAuditFlag(colKey, 'position_equation')
                    );
                    return (
                      <td
                        key={colKey}
                        className={`pt-1 pb-4 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double align-top ${
                          hasFlag ? 'bg-amber-100/80' : ''
                        }`}
                      >
                        <div>{formatFSNumber(reportsByColKey[colKey].totalAssets)}</div>
                        {renderInlineAuditBadge(colKey, ['position_assets', 'position_equation'])}
                      </td>
                    );
                  })}
                </tr>

                <tr id="draft-liabilities-section">
                  <td colSpan={condensedColSpan} className="pt-2 pb-1 font-bold uppercase">
                    LIABILITIES
                  </td>
                </tr>
                <tr>
                  <td colSpan={condensedColSpan} className="pb-1 font-bold">
                    Current Liabilities
                  </td>
                </tr>
                {sectionsHierarchy['Current Liabilities'] &&
                  Object.entries(sectionsHierarchy['Current Liabilities']).map(([groupName, subgroups]) => {
                    if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                    return (
                      <tr key={groupName}>
                        <td className="py-0.5 pl-8">{groupName}</td>
                        <td className="py-0.5 px-1 text-center font-bold align-top">
                          <input
                            type="text"
                            value={condensedNotes[groupName] ?? ''}
                            onChange={(e) => handleNoteChange(groupName, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            placeholder="✎"
                            title="Click to type a note, for example 6 or 6a"
                            aria-label={`Note for ${groupName}`}
                            className="w-12 text-center font-bold text-black fs-note-box"
                          />
                        </td>
                        {orderedColumns.map(({ colKey }) => (
                          <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                            {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                <tr>
                  <td className="pt-1 pb-3 pl-8 font-bold">Total Current Liabilities</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black">
                      {formatFSNumber(reportsByColKey[colKey].totalCurrentLiabilities)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="pt-1 pb-3 font-bold uppercase">TOTAL LIABILITIES</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => (
                    <td
                      key={colKey}
                      className="pt-1 pb-3 px-4 text-right font-bold tabular-nums border-t border-black border-b border-black"
                    >
                      {formatFSNumber(reportsByColKey[colKey].totalLiabilities)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="pt-1 pb-4 font-bold">Total Assets less Total Liabilities</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => (
                    <td
                      key={colKey}
                      className="pt-1 pb-4 px-4 text-right font-bold tabular-nums border-b-4 border-double border-black"
                    >
                      {formatFSNumber(reportsByColKey[colKey].assetsLessLiabilities)}
                    </td>
                  ))}
                </tr>

                <tr id="draft-equity-section">
                  <td colSpan={condensedColSpan} className="pt-2 pb-1 font-bold uppercase">
                    NET ASSETS/EQUITY
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5">Accumulated Surplus/(Deficit)</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                      {formatFSNumber(reportsByColKey[colKey].netAssetsEquity)}
                    </td>
                  ))}
                </tr>
                <tr
                  id="draft-total-equity-row"
                  className={
                    pulsedAnchorId === 'draft-total-equity-row'
                      ? 'bg-amber-200/70 transition-colors'
                      : ''
                  }
                >
                  <td className="pt-1 pb-2 font-bold">Total Net Assets/Equity</td>
                  <td></td>
                  {orderedColumns.map(({ colKey }) => {
                    const hasFlag = Boolean(getAuditFlag(colKey, 'position_equation'));
                    return (
                      <td
                        key={colKey}
                        className={`pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black border-b-4 border-double align-top ${
                          hasFlag ? 'bg-amber-100/80' : ''
                        }`}
                      >
                        <div>{formatFSNumber(reportsByColKey[colKey].netAssetsEquity)}</div>
                        {renderInlineAuditBadge(colKey, ['position_equation'])}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr>
                  <th className="py-1.5 pr-4 text-left font-normal uppercase w-3/5 text-sm">
                    ASSETS
                  </th>
                  {orderedColumns.map(({ colKey, label }) => (
                    <th key={colKey} className="py-1.5 px-4 text-center font-bold text-sm border-b border-black">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* 1. CURRENT ASSETS */}
                <tr id="draft-assets-section">
                  <td colSpan={detailedColSpan} className="pt-4 pb-2 font-bold">
                    Current Assets
                  </td>
                </tr>
                {sectionsHierarchy['Current Assets'] &&
                  Object.entries(sectionsHierarchy['Current Assets']).map(([groupName, subgroups]) => {
                    if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                    return (
                      <React.Fragment key={groupName}>
                        <tr>
                          <td className="pt-3 pb-1 pl-10 font-bold">{groupName}</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td key={colKey} className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                              {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                            </td>
                          ))}
                        </tr>
                        {Object.entries(subgroups).map(([subgroupName, items]) => {
                          if (hideZeroRows && !isSubgroupVisible(items)) return null;
                          const showSubgroupHeader = subgroupName !== 'General' && subgroupName !== groupName;
                          return (
                            <React.Fragment key={subgroupName}>
                              {showSubgroupHeader && (
                                <tr>
                                  <td className="pt-2 pb-0.5 pl-20 font-normal">{subgroupName}</td>
                                  {orderedColumns.map(({ colKey }) => (
                                    <td key={colKey} className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                      {formatFSNumber(sumItemsNet(items, reportsByColKey[colKey]))}
                                    </td>
                                  ))}
                                </tr>
                              )}
                              {renderItemsWithNetValue(items, showSubgroupHeader ? 'pl-32' : 'pl-20', true)}
                            </React.Fragment>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                <tr>
                  <td className="pt-3 pb-2 pl-10 font-bold">Total Current Assets</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                      {formatFSNumber(reportsByColKey[colKey].totalCurrentAssets)}
                    </td>
                  ))}
                </tr>

                {/* 2. NON-CURRENT ASSETS */}
                <tr>
                  <td colSpan={detailedColSpan} className="pt-4 pb-2 font-bold">
                    Non-Current Assets
                  </td>
                </tr>
                {sectionsHierarchy['Non-Current Assets'] &&
                  Object.entries(sectionsHierarchy['Non-Current Assets']).map(([groupName, subgroups]) => {
                    if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                    return (
                      <React.Fragment key={groupName}>
                        <tr>
                          <td className="pt-3 pb-1 pl-10 font-bold">{groupName}</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td key={colKey} className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                              {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                            </td>
                          ))}
                        </tr>
                        {Object.entries(subgroups).map(([subgroupName, items]) => {
                          if (hideZeroRows && !isSubgroupVisible(items)) return null;
                          const showSubgroupHeader = subgroupName !== 'General' && subgroupName !== groupName;
                          return (
                            <React.Fragment key={subgroupName}>
                              {showSubgroupHeader && (
                                <tr>
                                  <td className="pt-2 pb-0.5 pl-20 font-normal">{subgroupName}</td>
                                  {orderedColumns.map(({ colKey }) => (
                                    <td key={colKey} className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                      {formatFSNumber(sumItemsNet(items, reportsByColKey[colKey]))}
                                    </td>
                                  ))}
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
                            {orderedColumns.map(({ colKey }) => (
                              <td
                                key={colKey}
                                className="pt-1 pb-2 px-4 text-right font-bold tabular-nums border-t border-black"
                              >
                                {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                              </td>
                            ))}
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                <tr>
                  <td className="pt-3 pb-2 pl-10 font-bold">Total Non-Current Assets</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                      {formatFSNumber(reportsByColKey[colKey].totalNonCurrentAssets)}
                    </td>
                  ))}
                </tr>

                {/* TOTAL ASSETS */}
                <tr
                  id="draft-total-assets-row"
                  className={
                    pulsedAnchorId === 'draft-total-assets-row'
                      ? 'bg-amber-200/70 transition-colors'
                      : ''
                  }
                >
                  <td className="pt-4 pb-3 font-bold uppercase">TOTAL ASSETS</td>
                  {orderedColumns.map(({ colKey }) => {
                    const hasFlag = Boolean(
                      getAuditFlag(colKey, 'position_assets') ||
                        getAuditFlag(colKey, 'position_equation')
                    );
                    return (
                      <td
                        key={colKey}
                        className={`pt-4 pb-3 px-4 text-right font-bold tabular-nums align-top ${
                          hasFlag ? 'bg-amber-100/80' : ''
                        }`}
                      >
                        <div>{formatFSNumber(reportsByColKey[colKey].totalAssets)}</div>
                        {renderInlineAuditBadge(colKey, ['position_assets', 'position_equation'])}
                      </td>
                    );
                  })}
                </tr>

                {/* LIABILITIES */}
                <tr id="draft-liabilities-section">
                  <td colSpan={detailedColSpan} className="pt-5 pb-2 font-bold uppercase">
                    LIABILITIES
                  </td>
                </tr>
                <tr>
                  <td colSpan={detailedColSpan} className="pt-2 pb-2 font-bold">
                    Current Liabilities
                  </td>
                </tr>
                {sectionsHierarchy['Current Liabilities'] &&
                  Object.entries(sectionsHierarchy['Current Liabilities']).map(([groupName, subgroups]) => {
                    if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                    return (
                      <React.Fragment key={groupName}>
                        <tr>
                          <td className="pt-3 pb-1 pl-10 font-bold">{groupName}</td>
                          {orderedColumns.map(({ colKey }) => (
                            <td key={colKey} className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                              {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                            </td>
                          ))}
                        </tr>
                        {Object.entries(subgroups).map(([subgroupName, items]) => {
                          if (hideZeroRows && !isSubgroupVisible(items)) return null;
                          const showSubgroupHeader = subgroupName !== 'General' && subgroupName !== groupName;
                          return (
                            <React.Fragment key={subgroupName}>
                              {showSubgroupHeader && (
                                <tr>
                                  <td className="pt-2 pb-0.5 pl-20 font-normal">{subgroupName}</td>
                                  {orderedColumns.map(({ colKey }) => (
                                    <td key={colKey} className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                      {formatFSNumber(sumItemsNet(items, reportsByColKey[colKey]))}
                                    </td>
                                  ))}
                                </tr>
                              )}
                              {renderItemsWithNetValue(items, showSubgroupHeader ? 'pl-32' : 'pl-20', true)}
                            </React.Fragment>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                <tr>
                  <td className="pt-3 pb-2 pl-10 font-bold">Total Current Liabilities</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                      {formatFSNumber(reportsByColKey[colKey].totalCurrentLiabilities)}
                    </td>
                  ))}
                </tr>

                {sectionsHierarchy['Non-Current Liabilities'] &&
                  Object.values(sectionsHierarchy['Non-Current Liabilities']).some((subgroups) =>
                    isGroupVisible(subgroups)
                  ) && (
                    <>
                      <tr>
                        <td colSpan={detailedColSpan} className="pt-2 pb-2 font-bold">
                          Non-Current Liabilities
                        </td>
                      </tr>
                      {Object.entries(sectionsHierarchy['Non-Current Liabilities']).map(
                        ([groupName, subgroups]) => {
                          if (hideZeroRows && !isGroupVisible(subgroups)) return null;
                          return (
                            <React.Fragment key={groupName}>
                              <tr>
                                <td className="pt-3 pb-1 pl-10 font-bold">{groupName}</td>
                                {orderedColumns.map(({ colKey }) => (
                                  <td key={colKey} className="pt-3 pb-1 px-4 text-right font-bold tabular-nums">
                                    {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                                  </td>
                                ))}
                              </tr>
                              {Object.entries(subgroups).map(([subgroupName, items]) => {
                                if (hideZeroRows && !isSubgroupVisible(items)) return null;
                                const showSubgroupHeader = subgroupName !== 'General' && subgroupName !== groupName;
                                return (
                                  <React.Fragment key={subgroupName}>
                                    {showSubgroupHeader && (
                                      <tr>
                                        <td className="pt-2 pb-0.5 pl-20 font-normal">{subgroupName}</td>
                                        {orderedColumns.map(({ colKey }) => (
                                          <td key={colKey} className="pt-2 pb-0.5 px-4 text-right font-bold tabular-nums">
                                            {formatFSNumber(sumItemsNet(items, reportsByColKey[colKey]))}
                                          </td>
                                        ))}
                                      </tr>
                                    )}
                                    {renderItemsWithNetValue(items, showSubgroupHeader ? 'pl-32' : 'pl-20', true)}
                                  </React.Fragment>
                                );
                              })}
                            </React.Fragment>
                          );
                        }
                      )}
                    </>
                  )}

                <tr>
                  <td className="pt-1 pb-2 pl-10 font-bold">Total Non-Current Liabilities</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-1 pb-2 px-4 text-right font-bold tabular-nums">
                      {formatFSNumber(reportsByColKey[colKey].totalNonCurrentLiabilities)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="pt-3 pb-2 pl-10 font-bold">Total Liabilities</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-3 pb-2 px-4 text-right font-bold tabular-nums">
                      {formatFSNumber(reportsByColKey[colKey].totalLiabilities)}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="pt-4 pb-2 font-bold">Total Assets less Total Liabilities</td>
                  {orderedColumns.map(({ colKey }) => (
                    <td key={colKey} className="pt-4 pb-2 px-4 text-right font-bold tabular-nums">
                      {formatFSNumber(reportsByColKey[colKey].assetsLessLiabilities)}
                    </td>
                  ))}
                </tr>

                {/* NET ASSETS / EQUITY */}
                <tr id="draft-equity-section">
                  <td colSpan={detailedColSpan} className="pt-4 pb-2 font-bold">
                    Net Assets/Equity
                  </td>
                </tr>
                {sectionsHierarchy['Net Assets/Equity'] &&
                  Object.entries(sectionsHierarchy['Net Assets/Equity']).map(([groupName, subgroups]) => (
                    <React.Fragment key={groupName}>
                      <tr>
                        <td className="pt-2 pb-1 pl-10 font-bold">{groupName}</td>
                        {orderedColumns.map(({ colKey }) => (
                          <td key={colKey} className="pt-2 pb-1 px-4 text-right font-bold tabular-nums">
                            {formatFSNumber(sumSubgroupsNet(subgroups, reportsByColKey[colKey]))}
                          </td>
                        ))}
                      </tr>
                      {Object.values(subgroups)
                        .flat()
                        .map((item) => {
                          if (!isItemVisible(item)) return null;
                          return (
                            <tr key={item.id} data-block={item.id}>
                              <td className="py-0.5 pl-20">{nameWithIssue(item)}</td>
                              {orderedColumns.map(({ colKey }) => (
                                <td key={colKey} className="py-0.5 px-4 text-right tabular-nums">
                                  {amountCell(item, colKey, reportsByColKey[colKey].values[item.id] || 0)}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  ))}
                <tr
                  id="draft-total-equity-row"
                  className={
                    pulsedAnchorId === 'draft-total-equity-row'
                      ? 'bg-amber-200/70 transition-colors'
                      : ''
                  }
                >
                  <td className="pt-4 pb-3 font-bold">Total Net Assets/Equity</td>
                  {orderedColumns.map(({ colKey }) => {
                    const hasFlag = Boolean(getAuditFlag(colKey, 'position_equation'));
                    return (
                      <td
                        key={colKey}
                        className={`pt-4 pb-3 px-4 text-right font-bold tabular-nums align-top ${
                          hasFlag ? 'bg-amber-100/80' : ''
                        }`}
                      >
                        <div>{formatFSNumber(reportsByColKey[colKey].netAssetsEquity)}</div>
                        {renderInlineAuditBadge(colKey, ['position_equation'])}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
    </LineNoteProvider>
  );
};
