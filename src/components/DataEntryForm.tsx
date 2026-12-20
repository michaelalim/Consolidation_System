import { IS_FUNDS_APP } from '../appVariant';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  BudgetComparisonDraft,
  Division,
  LineItemDefinition,
  FinancialDataStore,
  DivisionAggregationRecord,
  AggregationMetadataStore,
  StagedEntry,
  TopEntryDraft,
} from '../types/fs';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { getComparativeYear } from '../utils/yearUtils';
import { AGGREGATED_ACCUMULATED_DEPRECIATION_ID } from '../data/defaultLineItems';
import { SearchableLineItemSelect, normalizeAlphanumeric } from './SearchableLineItemSelect';
import * as XLSX from 'xlsx';
import { 
  Plus, 
  Trash2, 
  Check, 
  FileText, 
  ChevronRight, 
  ChevronDown,
  ChevronUp,
  Layers, 
  RotateCcw,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Zap,
  ArrowDown,
  AlertCircle,
  Calculator,
  Upload,
  Keyboard,
  Info,
  X,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { BudgetComparisonEntryTable } from './BudgetComparisonEntryTable';
import { TypeAmountsModal } from './TypeAmountsModal';
import { useLockedYears } from '../utils/lockedYears';

const TYPE_STATEMENT_NAMES: Record<FinancialStatementType, string> = {
  position: 'Balance Sheet',
  performance: 'Income & Expenses',
  cash_flows: 'Cash Flows',
  net_assets: 'Net Assets / Equity',
  budget_comparison: 'Budget vs. Actual',
};
import { RecentlyOpened } from './RecentlyOpened';
import { ExcelPositionImportModal, MultiStatementSaveItem } from './ExcelPositionImportModal';
import { fileFingerprint, findUploadedFile, rememberUploadedFile, type UploadedFileRecord } from '../utils/uploadedFiles';
import { TipsButton } from './TipsButton';
import { calculateCashFlowsSummary } from '../utils/cashFlowCalculations';
import { calculateNetAssetsSummary } from '../utils/netAssetsCalculations';
import {
  loadBudgetComparisonNotes,
  saveBudgetComparisonNotes,
} from '../utils/budgetComparisonCalculations';
import { STATEMENT_DISPLAY_NAMES } from '../utils/excelImportPosition';

export type { FinancialStatementType };

interface StatementEncodingMeta {
  topPlaceholder: string;
  rowPlaceholder: string;
  batchExampleTyped: string;
  batchExampleMatched: string;
}

const STATEMENT_ENCODING_META: Record<FinancialStatementType, StatementEncodingMeta> = {
  position: {
    topPlaceholder: 'Type or click to choose account (e.g. Cash, Office Equip)...',
    rowPlaceholder: 'Enter account (e.g. Cash, Office Equip)...',
    batchExampleTyped: 'cash collecting',
    batchExampleMatched: 'Cash - Collecting Officer',
  },
  performance: {
    topPlaceholder: 'Type or click to choose line item (e.g. Salaries, Office Supplies)...',
    rowPlaceholder: 'Enter line item (e.g. Salaries, Office Supplies)...',
    batchExampleTyped: 'salaries regular',
    batchExampleMatched: 'Salaries and Wages - Regular',
  },
  cash_flows: {
    topPlaceholder: 'Type or click to choose line item (e.g. Notice of Cash Allocation, Personnel Services)...',
    rowPlaceholder: 'Enter line item (e.g. Receipt of NCA, Personnel Services)...',
    batchExampleTyped: 'payment personnel',
    batchExampleMatched: 'Payment of personnel services',
  },
  net_assets: {
    topPlaceholder: 'Type or click to choose line item (e.g. Surplus/(Deficit), Prior period errors)...',
    rowPlaceholder: 'Enter line item (e.g. Surplus/(Deficit), Accounting Policy)...',
    batchExampleTyped: 'surplus deficit',
    batchExampleMatched: 'Surplus/(Deficit) for the Period',
  },
  budget_comparison: {
    topPlaceholder: 'Use the table form below to encode budget & actual amounts...',
    rowPlaceholder: 'Use the table form...',
    batchExampleTyped: 'tax revenue',
    batchExampleMatched: 'Tax Revenue',
  },
};

interface DataEntryFormProps {
  divisions: Division[];
  lineItems: LineItemDefinition[];
  selectedDivisionId: string;
  onSelectDivision?: (divisionId: string) => void;
  selectedYear: string;
  /** Region VI: lets "Recently opened" switch the year. */
  onSelectYear?: (year: string) => void;
  dataStore: FinancialDataStore;
  aggregationStore?: AggregationMetadataStore;
  onSaveBatchAmounts: (
    year: string,
    divisionId: string,
    entries: { lineItemId: string; amount: number }[],
    aggregationRecords?: DivisionAggregationRecord[]
  ) => void;
  onDeleteAmount: (year: string, divisionId: string, lineItemId: string) => void;
  onDeleteAllDivisionAmounts: (year: string, divisionId: string) => void;
  onNavigateToViewFS: () => void;
  onAddLineItemPrompt: (name: string, group: string) => void;
  /** Adds an account right away (used when breaking down combined depreciation in the upload review). */
  onAddLineItem?: (item: Omit<LineItemDefinition, 'id' | 'order'>, afterId?: string) => string;
  onDeleteLineItemPrompt: (item: LineItemDefinition) => void;
  selectedStatement?: FinancialStatementType;
  onSelectStatement?: (stmt: FinancialStatementType) => void;
  stagedBatchesByKey?: Record<string, StagedEntry[]>;
  onStagedBatchesChange?: React.Dispatch<React.SetStateAction<Record<string, StagedEntry[]>>>;
  topDraftsByKey?: Record<string, TopEntryDraft>;
  onTopDraftsChange?: React.Dispatch<React.SetStateAction<Record<string, TopEntryDraft>>>;
  budgetDraftsByKey?: Record<string, BudgetComparisonDraft>;
  onBudgetDraftChange?: (draftKey: string, draft: BudgetComparisonDraft | null) => void;
  /** Opens Settings → Data Bank (the full list of saved amounts). */
  onOpenDataBank?: () => void;
}

const EMPTY_TOP_DRAFT: TopEntryDraft = {
  selectedItemId: '',
  rawText: '',
  amountInput: '',
};

export const DataEntryForm: React.FC<DataEntryFormProps> = ({
  divisions,
  lineItems,
  selectedDivisionId,
  onSelectDivision,
  selectedYear,
  onSelectYear,
  dataStore,
  aggregationStore,
  onSaveBatchAmounts,
  onDeleteAmount,
  onDeleteAllDivisionAmounts,
  onNavigateToViewFS,
  onAddLineItemPrompt,
  onAddLineItem,
  onDeleteLineItemPrompt,
  selectedStatement: controlledStatement,
  onSelectStatement,
  stagedBatchesByKey: controlledStagedBatchesByKey,
  onStagedBatchesChange,
  topDraftsByKey: controlledTopDraftsByKey,
  onTopDraftsChange,
  budgetDraftsByKey,
  onBudgetDraftChange,
  onOpenDataBank,
}) => {
  // Financial Statement selection (synced across views when controlled)
  const [internalStatement, setInternalStatement] = useState<FinancialStatementType>('position');
  const selectedStatement = controlledStatement ?? internalStatement;
  const setSelectedStatement = onSelectStatement ?? setInternalStatement;
  const batchKey = `${selectedYear}::${selectedDivisionId}::${selectedStatement}`;
  
  // Default: Remove balances that are zero balance as requested!
  const [showZeroBalancesInLedger, setShowZeroBalancesInLedger] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [isSelectMultipleMode, setIsSelectMultipleMode] = useState(false);
  const [selectedRecordedIds, setSelectedRecordedIds] = useState<string[]>([]);
  const [deletedHistory, setDeletedHistory] = useState<
    { year: string; divisionId: string; entries: { lineItemId: string; amount: number }[] }[]
  >([]);
  const [pendingDeleteRecordedItem, setPendingDeleteRecordedItem] = useState<LineItemDefinition | null>(null);
  const [pendingDeleteSelectedRecorded, setPendingDeleteSelectedRecorded] = useState(false);
  const [expandedLedgerAggIds, setExpandedLedgerAggIds] = useState<Record<string, boolean>>({});
  const [isLedgerAggBannerExpanded, setIsLedgerAggBannerExpanded] = useState(false);
  const [isEditingJan1_2024, setIsEditingJan1_2024] = useState(false);
  const [jan1_2024Input, setJan1_2024Input] = useState('');
  const [pendingConfirmJan1_2024, setPendingConfirmJan1_2024] = useState<{
    lineItemId: 'cf-sum-beg-cash' | 'na-beg-balance';
    accountName: string;
    previousAmount: number;
    newAmount: number;
  } | null>(null);

  useEffect(() => {
    setSelectedRecordedIds([]);
    setIsSelectMultipleMode(false);
    setExpandedLedgerAggIds({});
    setIsLedgerAggBannerExpanded(false);
    setIsEditingJan1_2024(false);
    setPendingConfirmJan1_2024(null);
  }, [selectedYear, selectedDivisionId, selectedStatement]);

  // Top Quick Account Selector state (isolated per financial statement / division / year in memory)
  const [internalTopDraftsByKey, setInternalTopDraftsByKey] = useState<Record<string, TopEntryDraft>>({});
  const activeTopDraftsByKey = controlledTopDraftsByKey ?? internalTopDraftsByKey;
  const setTopDraftsMap = onTopDraftsChange ?? setInternalTopDraftsByKey;
  const currentTopDraft = activeTopDraftsByKey[batchKey] ?? EMPTY_TOP_DRAFT;
  const topSelectedItemId = currentTopDraft.selectedItemId;
  const topRawText = currentTopDraft.rawText;
  const topAmountInput = currentTopDraft.amountInput;

  const updateCurrentTopDraft = (
    updater: (prev: TopEntryDraft) => TopEntryDraft
  ) => {
    setTopDraftsMap((prevMap) => {
      const curr = prevMap[batchKey] ?? EMPTY_TOP_DRAFT;
      const next = updater(curr);
      if (!next.selectedItemId && !next.rawText && !next.amountInput) {
        if (!(batchKey in prevMap)) return prevMap;
        const copy = { ...prevMap };
        delete copy[batchKey];
        return copy;
      }
      return {
        ...prevMap,
        [batchKey]: next,
      };
    });
  };

  const setTopSelectedItemId = (value: string) =>
    updateCurrentTopDraft((prev) => ({ ...prev, selectedItemId: value }));
  const setTopRawText = (value: string) =>
    updateCurrentTopDraft((prev) => ({ ...prev, rawText: value }));
  const setTopAmountInput = (value: string) =>
    updateCurrentTopDraft((prev) => ({ ...prev, amountInput: value }));

  const [topFeedbackMsg, setTopFeedbackMsg] = useState<string | null>(null);
  const topLineItemInputRef = useRef<HTMLInputElement>(null);
  const topAmountInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadFeedback, setUploadFeedback] = useState<{ message: string; isError?: boolean } | null>(null);
  const [budgetImportRefreshKey, setBudgetImportRefreshKey] = useState(0);
  const [positionImportModal, setPositionImportModal] = useState<{
    isOpen: boolean;
    workbook: XLSX.WorkBook | null;
    fileName: string;
    hash?: string;
  }>({
    isOpen: false,
    workbook: null,
    fileName: '',
  });
  // Region VI: the same Excel file (same content) was already saved once.
  const [sameFileAsk, setSameFileAsk] = useState<{
    record: UploadedFileRecord;
    open: () => void;
  } | null>(null);

  useEffect(() => {
    setTopFeedbackMsg(null);
  }, [batchKey]);

  const activeEncodingMeta = STATEMENT_ENCODING_META[selectedStatement];

  // Keyboard navigation refs for batch table rows
  const lineItemInputRefs = useRef<{ [rowId: string]: HTMLInputElement | null }>({});
  const amountInputRefs = useRef<{ [rowId: string]: HTMLInputElement | null }>({});
  const [rowToFocusAfterRender, setRowToFocusAfterRender] = useState<string | null>(null);

  // Erroneous Line Items Modal state (opened when user tries to Save All while red items exist)
  const [erroneousModalState, setErroneousModalState] = useState<{
    isOpen: boolean;
    invalidCount: number;
    validCount: number;
    invalidRows: StagedEntry[];
    validEntriesToSave: {
      lineItemId: string;
      amount: number;
      rowId: string;
      aggregationRecord?: DivisionAggregationRecord;
    }[];
  }>({
    isOpen: false,
    invalidCount: 0,
    validCount: 0,
    invalidRows: [],
    validEntriesToSave: [],
  });

  const activeStatementLineItems = useMemo(() => {
    return lineItems.filter((item) => (item.statementType || 'position') === selectedStatement);
  }, [lineItems, selectedStatement]);

  const NON_ENCODABLE_CASH_FLOW_IDS = useMemo(
    () =>
      selectedYear === '2024'
        ? new Set(['cf-sum-end-cash', 'cf-sum-net-inc-dec'])
        : new Set(['cf-sum-beg-cash', 'cf-sum-end-cash', 'cf-sum-net-inc-dec']),
    [selectedYear]
  );

  const NON_ENCODABLE_NET_ASSETS_IDS = useMemo(
    () =>
      selectedYear === '2024'
        ? new Set(['na-restated-balance', 'na-end-balance'])
        : new Set(['na-beg-balance', 'na-restated-balance', 'na-end-balance']),
    [selectedYear]
  );

  const NON_ENCODABLE_SUMMARY_IDS = useMemo(
    () => new Set([...NON_ENCODABLE_CASH_FLOW_IDS, ...NON_ENCODABLE_NET_ASSETS_IDS]),
    [NON_ENCODABLE_CASH_FLOW_IDS, NON_ENCODABLE_NET_ASSETS_IDS]
  );

  const encodableStatementLineItems = useMemo(() => {
    return activeStatementLineItems.filter((item) => !NON_ENCODABLE_SUMMARY_IDS.has(item.id));
  }, [activeStatementLineItems, NON_ENCODABLE_SUMMARY_IDS]);

  // Excel upload may inspect comparative FY 2024 columns even while active workspace year is FY 2025+,
  // so keep cf-sum-beg-cash and na-beg-balance available for Excel mapping & matching.
  const excelImportEncodableItems = useMemo(() => {
    if (selectedStatement === 'cash_flows') {
      return activeStatementLineItems.filter(
        (item) => item.id !== 'cf-sum-end-cash' && item.id !== 'cf-sum-net-inc-dec'
      );
    }
    if (selectedStatement === 'net_assets') {
      return activeStatementLineItems.filter(
        (item) => item.id !== 'na-restated-balance' && item.id !== 'na-end-balance'
      );
    }
    return encodableStatementLineItems;
  }, [selectedStatement, activeStatementLineItems, encodableStatementLineItems]);

  const sameNameVariantsByNormName = useMemo(() => {
    const byName = new Map<string, LineItemDefinition[]>();
    encodableStatementLineItems.forEach((item) => {
      const key = normalizeAlphanumeric(item.name);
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
  }, [encodableStatementLineItems]);

  const formatItemPlacementPath = (item: LineItemDefinition): string => {
    const parts = [item.subsection, item.group, item.subgroup]
      .filter((part): part is string => Boolean(part))
      .filter((part, idx, arr) => idx === 0 || part.toLowerCase() !== arr[idx - 1]?.toLowerCase());
    return parts.join(' → ');
  };

  const getRowSameNameVariants = (row: StagedEntry): LineItemDefinition[] => {
    const rowDef = row.lineItemId
      ? encodableStatementLineItems.find((i) => i.id === row.lineItemId)
      : undefined;
    const key = normalizeAlphanumeric(rowDef?.name || row.rawText || '');
    return key ? sameNameVariantsByNormName.get(key) || [] : [];
  };

  const isRowAmbiguous = (row: StagedEntry): boolean => {
    if (row.lineItemId && encodableStatementLineItems.some((i) => i.id === row.lineItemId)) {
      return false;
    }
    return getRowSameNameVariants(row).length > 1;
  };

  // Determines whether a staged entry's line item is invalid / not in the official line items database for the active statement
  const isRowLineItemInvalid = (row: StagedEntry): boolean => {
    const hasText = Boolean(row.rawText && row.rawText.trim());
    const hasItem = Boolean(row.lineItemId);
    const hasAmount = Boolean(row.amount && row.amount.trim() && parseNumberInput(row.amount) !== 0);

    // If row has an explicit lineItemId, verify it really exists in encodableStatementLineItems
    if (hasItem) {
      const exists = encodableStatementLineItems.some((item) => item.id === row.lineItemId);
      return !exists;
    }

    // If user wrote text matching multiple official placements (e.g. Miscellaneous Income), it is valid in DB but needs placement selection
    if (hasText && isRowAmbiguous(row)) {
      return false;
    }

    // If user wrote text or entered an amount, but no recognized lineItemId was matched:
    if (hasText || hasAmount) {
      if (hasText) {
        const matches = encodableStatementLineItems.filter(
          (item) => item.name.toLowerCase().trim() === row.rawText!.toLowerCase().trim()
        );
        if (matches.length === 1) return false;
      }
      return true; // Not in the database of line items for active statement!
    }

    // Completely blank row (not yet edited)
    return false;
  };

  const topSameNameVariants = useMemo(() => {
    const selectedDef = topSelectedItemId
      ? encodableStatementLineItems.find((i) => i.id === topSelectedItemId)
      : undefined;
    const key = normalizeAlphanumeric(selectedDef?.name || topRawText || '');
    return key ? sameNameVariantsByNormName.get(key) || [] : [];
  }, [encodableStatementLineItems, topSelectedItemId, topRawText, sameNameVariantsByNormName]);

  const isTopAmbiguous = Boolean(
    topSameNameVariants.length > 1 &&
      (!topSelectedItemId || !encodableStatementLineItems.some((i) => i.id === topSelectedItemId))
  );

  // Top account invalid check
  const isTopInvalid = Boolean(
    (topRawText.trim() || (topAmountInput.trim() && parseNumberInput(topAmountInput) !== 0)) &&
      !isTopAmbiguous &&
      !encodableStatementLineItems.some(
        (i) =>
          i.id === topSelectedItemId ||
          (topRawText.trim() &&
            i.name.toLowerCase().trim() === topRawText.toLowerCase().trim() &&
            encodableStatementLineItems.filter(
              (m) => m.name.toLowerCase().trim() === topRawText.toLowerCase().trim()
            ).length === 1)
      )
  );

  // Staged rows for batch multiple entries (isolated per statement/division/year in memory)
  const [internalStagedBatchesByKey, setInternalStagedBatchesByKey] = useState<
    Record<string, StagedEntry[]>
  >({});
  const activeStagedBatchesByKey = controlledStagedBatchesByKey ?? internalStagedBatchesByKey;
  const setStagedBatchesMap = onStagedBatchesChange ?? setInternalStagedBatchesByKey;
  const stagedEntries = activeStagedBatchesByKey[batchKey] ?? [];
  const setStagedEntries = (updater: React.SetStateAction<StagedEntry[]>) => {
    setStagedBatchesMap((prevMap) => {
      const currRows = prevMap[batchKey] ?? [];
      const nextRows = typeof updater === 'function' ? updater(currRows) : updater;
      if (nextRows.length === 0) {
        if (!(batchKey in prevMap)) return prevMap;
        const copy = { ...prevMap };
        delete copy[batchKey];
        return copy;
      }
      return {
        ...prevMap,
        [batchKey]: nextRows,
      };
    });
  };

  // Track which row dropdown is currently open to elevate its stacking context
  const [activeDropdownRowId, setActiveDropdownRowId] = useState<string | null>(null);

  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [isTypeAmountsOpen, setIsTypeAmountsOpen] = useState(false);
  const lockedYearsForEntry = useLockedYears();
  const skipNextSaveMsgClearRef = useRef(false);

  // Confirmation for discarding staged entries
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);

  // Confirmation for Delete All Records function (Reset all to zero)
  const [isDeleteAllConfirmOpen, setIsDeleteAllConfirmOpen] = useState(false);

  useEffect(() => {
    setActiveDropdownRowId(null);
    if (skipNextSaveMsgClearRef.current) {
      skipNextSaveMsgClearRef.current = false;
    } else {
      setSaveSuccessMsg(null);
    }
    setIsDiscardConfirmOpen(false);
  }, [batchKey]);

  // Automatically focus newly added row after render
  useEffect(() => {
    if (rowToFocusAfterRender) {
      const el = lineItemInputRefs.current[rowToFocusAfterRender];
      if (el) {
        el.focus();
        el.select();
      }
      setRowToFocusAfterRender(null);
    }
  }, [rowToFocusAfterRender, stagedEntries]);

  const currentDivision = divisions.find((d) => d.id === selectedDivisionId) || divisions[0];
  const comparativeYear = getComparativeYear(selectedYear);

  // Compute live Statement of Cash Flows summary and reconciliation balances
  const cashFlowsSummary = useMemo(() => {
    return calculateCashFlowsSummary(lineItems, dataStore, selectedYear, selectedDivisionId);
  }, [lineItems, dataStore, selectedYear, selectedDivisionId]);

  // Compute live Statement of Changes in Net Assets/Equity summary and reconciliation balances
  const netAssetsSummary = useMemo(() => {
    return calculateNetAssetsSummary(dataStore, selectedYear, selectedDivisionId);
  }, [dataStore, selectedYear, selectedDivisionId]);

  // Stored records in database for this division & year with Cash Flows & Net Assets reconciliation rules applied
  const currentDbEntries = useMemo(() => {
    const raw = (dataStore[selectedYear] && dataStore[selectedYear][selectedDivisionId]) || {};
    if (selectedStatement === 'cash_flows') {
      const merged = { ...raw };

      // Rule 1: Cash and Cash Equivalents, January 1 should equal the balance of Cash and Cash Equivalents,
      // December 31 of the previous period by default
      if (merged['cf-sum-beg-cash'] === undefined && cashFlowsSummary.january1Cash !== 0) {
        merged['cf-sum-beg-cash'] = cashFlowsSummary.january1Cash;
      }

      // Net Increase (Decrease) in Cash and Cash Equivalents
      if (merged['cf-sum-net-inc-dec'] === undefined && cashFlowsSummary.netIncreaseDecrease !== 0) {
        merged['cf-sum-net-inc-dec'] = cashFlowsSummary.netIncreaseDecrease;
      }

      // Rule 2: Cash and Cash Equivalents, December 31 of the current year should equal Increase(Decrease)
      // in Cash and Cash Equivalents + FX Effects added to (subtracted from) Cash and Cash Equivalents, January 1
      const effectiveJan1 = merged['cf-sum-beg-cash'] !== undefined ? merged['cf-sum-beg-cash'] : cashFlowsSummary.january1Cash;
      const effectiveNet = merged['cf-sum-net-inc-dec'] !== undefined ? merged['cf-sum-net-inc-dec'] : cashFlowsSummary.netIncreaseDecrease;
      const effectiveFx = merged['cf-sum-fx-effects'] || 0;
      merged['cf-sum-end-cash'] = effectiveJan1 + effectiveNet + effectiveFx;

      return merged;
    }
    if (selectedStatement === 'net_assets') {
      const merged = { ...raw };
      if (selectedYear !== '2024' || merged['na-beg-balance'] === undefined) {
        merged['na-beg-balance'] = netAssetsSummary.january1Balance;
      }
      merged['na-restated-balance'] = netAssetsSummary.restatedBalance;
      merged['na-end-balance'] = netAssetsSummary.december31Balance;
      return merged;
    }
    return raw;
  }, [dataStore, selectedYear, selectedDivisionId, selectedStatement, cashFlowsSummary, netAssetsSummary]);

  const divisionAggMap = useMemo(() => {
    return aggregationStore?.[selectedYear]?.[selectedDivisionId] || {};
  }, [aggregationStore, selectedYear, selectedDivisionId]);

  const ledgerAggRecords = useMemo(() => {
    return activeStatementLineItems
      .map((item) => {
        const rec = divisionAggMap[item.id];
        const savedAmt = currentDbEntries[item.id] || 0;
        if (!rec || Math.abs(savedAmt) < 0.005) return null;
        return { item, rec };
      })
      .filter((entry): entry is { item: LineItemDefinition; rec: DivisionAggregationRecord } => entry !== null);
  }, [activeStatementLineItems, divisionAggMap, currentDbEntries]);

  const handleStartEditJan1_2024 = () => {
    const targetItemId = selectedStatement === 'net_assets' ? 'na-beg-balance' : 'cf-sum-beg-cash';
    const fallbackVal =
      selectedStatement === 'net_assets'
        ? netAssetsSummary.january1Balance
        : cashFlowsSummary.january1Cash;
    const currentVal =
      currentDbEntries[targetItemId] !== undefined
        ? currentDbEntries[targetItemId]
        : fallbackVal;
    setJan1_2024Input(currentVal ? formatAccounting(currentVal) : '');
    setIsEditingJan1_2024(true);
  };

  const handleSaveJan1_2024 = () => {
    const parsedVal = parseNumberInput(jan1_2024Input);
    const targetItemId: 'cf-sum-beg-cash' | 'na-beg-balance' =
      selectedStatement === 'net_assets' ? 'na-beg-balance' : 'cf-sum-beg-cash';
    const accountName =
      selectedStatement === 'net_assets'
        ? 'Balance at January 1 (Statement of Changes in Net Assets/Equity)'
        : 'Cash and Cash Equivalents, January 1 (Statement of Cash Flows)';
    const fallbackVal =
      selectedStatement === 'net_assets'
        ? netAssetsSummary.january1Balance
        : cashFlowsSummary.january1Cash;
    const previousAmount =
      currentDbEntries[targetItemId] !== undefined ? currentDbEntries[targetItemId] : fallbackVal;

    setPendingConfirmJan1_2024({
      lineItemId: targetItemId,
      accountName,
      previousAmount,
      newAmount: parsedVal,
    });
  };

  // Master accounts list in database: Zero balance items removed by default, automatically added as amounts are encoded
  const ledgerAccountsList = useMemo(() => {
    return activeStatementLineItems.filter((item) => {
      const q = ledgerSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.subgroup && item.subgroup.toLowerCase().includes(q));

      const hasAmount = currentDbEntries[item.id] !== undefined && currentDbEntries[item.id] !== 0;
      if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID && !hasAmount) {
        return false;
      }
      const isEditable2024Jan1 =
        selectedYear === '2024' &&
        ((selectedStatement === 'cash_flows' && item.id === 'cf-sum-beg-cash') ||
          (selectedStatement === 'net_assets' && item.id === 'na-beg-balance'));
      // Default: remove zero balance items, only show active amounts (keep 2024 Jan 1 visible for adjustment)
      const matchesZeroFilter = showZeroBalancesInLedger ? true : hasAmount || isEditable2024Jan1;

      return matchesSearch && matchesZeroFilter;
    });
  }, [activeStatementLineItems, currentDbEntries, ledgerSearch, showZeroBalancesInLedger, selectedStatement, selectedYear]);

  // Row update handlers
  const handleUpdateStagedRow = (
    id: string,
    field: 'lineItemId' | 'rawText' | 'amount',
    value: string
  ) => {
    setStagedEntries((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        return { ...row, [field]: value };
      })
    );
  };

  const handleAddStagedRow = () => {
    setStagedEntries((prev) => [
      ...prev,
      { id: `stage-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`, lineItemId: '', rawText: '', amount: '' },
    ]);
  };

  const handleAdd5StagedRows = () => {
    const newRows: StagedEntry[] = Array.from({ length: 5 }, (_, i) => ({
      id: `stage-${Date.now()}-${i}-${Math.random().toString(36).substr(2, 4)}`,
      lineItemId: '',
      rawText: '',
      amount: '',
    }));
    setStagedEntries((prev) => [...prev, ...newRows]);
  };

  const handleRemoveStagedRow = (id: string) => {
    setStagedEntries((prev) => prev.filter((row) => row.id !== id));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellStyles: true });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setUploadFeedback({ message: 'The uploaded file has no sheets.', isError: true });
        return;
      }

      const hash = IS_FUNDS_APP ? '' : await fileFingerprint(buffer);
      const open = () =>
        setPositionImportModal({
          isOpen: true,
          workbook,
          fileName: file.name,
          hash,
        });
      const already = IS_FUNDS_APP ? undefined : findUploadedFile(hash);
      if (already) {
        setSameFileAsk({ record: already, open });
      } else {
        // Open the smart Year-Header & Misspelling-Tolerant Review Importer for all financial statements
        open();
      }
    } catch (err) {
      console.error('Failed to parse uploaded file:', err);
      setUploadFeedback({ message: 'Failed to read file. Please upload a valid .xlsx, .xls, or .csv file.', isError: true });
      setTimeout(() => setUploadFeedback(null), 7000);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Top Quick Account Selector action: Add or update directly in the batch staging list
  const handleAddTopItemToBatch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!topSelectedItemId && !topRawText.trim()) return;

    // Resolve by explicit ID first so duplicate-named accounts (e.g. Miscellaneous Income) keep their chosen section
    const resolvedById = topSelectedItemId
      ? encodableStatementLineItems.find((i) => i.id === topSelectedItemId)
      : undefined;
    const exactNameMatches =
      !resolvedById && topRawText.trim()
        ? encodableStatementLineItems.filter(
            (i) => i.name.toLowerCase().trim() === topRawText.toLowerCase().trim()
          )
        : [];
    if (!resolvedById && topSameNameVariants.length > 1) {
      setTopFeedbackMsg(
        `Multiple official placements exist for "${topSameNameVariants[0].name}" — please select Option 1 or Option 2 below before adding.`
      );
      return;
    }
    const resolvedItem =
      resolvedById || (exactNameMatches.length === 1 ? exactNameMatches[0] : undefined);

    const targetItemId = resolvedItem ? resolvedItem.id : '';
    const targetItemName = resolvedItem ? resolvedItem.name : topRawText.trim();

    // Check if account already exists in staged rows
    const existingIndex = targetItemId
      ? stagedEntries.findIndex((r) => r.lineItemId === targetItemId)
      : -1;

    if (existingIndex >= 0) {
      setStagedEntries((prev) =>
        prev.map((r, idx) =>
          idx === existingIndex
            ? { ...r, amount: topAmountInput.trim() || r.amount, rawText: targetItemName }
            : r
        )
      );
      setTopFeedbackMsg(`Updated "${targetItemName}" in batch rows.`);
    } else {
      const firstBlankIndex = stagedEntries.findIndex(
        (r) => !r.lineItemId && !r.rawText && !r.amount
      );
      if (firstBlankIndex >= 0) {
        setStagedEntries((prev) =>
          prev.map((r, idx) =>
            idx === firstBlankIndex
              ? {
                  ...r,
                  lineItemId: targetItemId,
                  rawText: targetItemName,
                  amount: topAmountInput.trim(),
                }
              : r
          )
        );
      } else {
        setStagedEntries((prev) => [
          ...prev,
          {
            id: `stage-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            lineItemId: targetItemId,
            rawText: targetItemName,
            amount: topAmountInput.trim(),
          },
        ]);
      }
      setTopFeedbackMsg(`Added "${targetItemName}" to batch rows below.`);
    }

    setTimeout(() => setTopFeedbackMsg(null), 3000);
    updateCurrentTopDraft(() => EMPTY_TOP_DRAFT);
    setTimeout(() => {
      topLineItemInputRef.current?.focus();
    }, 40);
  };

  // Save all valid staged rows to database
  // If there are invalid/unrecognized line items, disallow direct saving and prompt user with option to save all except invalid items!
  const handleSaveAllStagedToDatabase = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const activeRows = stagedEntries.filter((r) => {
      const hasText = Boolean(r.rawText && r.rawText.trim());
      const hasItem = Boolean(r.lineItemId);
      const hasAmount = Boolean(r.amount && r.amount.trim());
      return hasText || hasItem || hasAmount;
    });

    if (activeRows.length === 0) return;

    // Check which rows are invalid (not in database) or ambiguous (needs section placement choice)
    const invalidRows = activeRows.filter((r) => isRowLineItemInvalid(r) || isRowAmbiguous(r));

    // Extract valid rows with amounts
    const validEntriesToSave: {
      lineItemId: string;
      amount: number;
      rowId: string;
      aggregationRecord?: DivisionAggregationRecord;
    }[] = [];
    activeRows.forEach((row) => {
      if (!isRowLineItemInvalid(row) && !isRowAmbiguous(row)) {
        let resolvedId = row.lineItemId;
        if (!resolvedId && row.rawText) {
          const matches = encodableStatementLineItems.filter(
            (i) => i.name.toLowerCase().trim() === row.rawText!.toLowerCase().trim()
          );
          if (matches.length === 1) resolvedId = matches[0].id;
        }
        if (resolvedId && row.amount && row.amount.trim() !== '') {
          const parsedAmt = parseNumberInput(row.amount);
          const resolvedDef = encodableStatementLineItems.find((i) => i.id === resolvedId);
          const validAggRecord =
            row.aggregationRecord && Math.abs(parsedAmt - row.aggregationRecord.totalAmount) < 0.01
              ? {
                  ...row.aggregationRecord,
                  lineItemId: resolvedId,
                  lineItemName: resolvedDef?.name || row.aggregationRecord.lineItemName,
                }
              : undefined;
          validEntriesToSave.push({
            lineItemId: resolvedId,
            amount: parsedAmt,
            rowId: row.id,
            aggregationRecord: validAggRecord,
          });
        }
      }
    });

    // If there is ANY line item that is not in the database, do not allow direct saving!
    // Prompt the user with the option to save all except the erroneous line items:
    if (invalidRows.length > 0) {
      setErroneousModalState({
        isOpen: true,
        invalidCount: invalidRows.length,
        validCount: validEntriesToSave.length,
        invalidRows,
        validEntriesToSave,
      });
      return;
    }

    if (validEntriesToSave.length === 0) {
      setTopFeedbackMsg('Please enter an amount for at least one valid line item before saving.');
      return;
    }

    const aggRecordsToSave = validEntriesToSave
      .map((e) => e.aggregationRecord)
      .filter((rec): rec is DivisionAggregationRecord => Boolean(rec));

    // Direct save when all active rows are valid:
    onSaveBatchAmounts(
      selectedYear,
      selectedDivisionId,
      validEntriesToSave.map(({ lineItemId, amount }) => ({ lineItemId, amount })),
      aggRecordsToSave.length > 0 ? aggRecordsToSave : undefined
    );

    setSaveSuccessMsg(`Saved ${validEntriesToSave.length} entries for ${currentDivision?.name} (FY ${selectedYear}).`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);

    // Reset staged rows after saving
    setStagedEntries([]);
  };

  // Option Handler: Save all except the line items that are highlighted red / erroneous
  const handleSaveValidExceptErroneous = () => {
    const { validEntriesToSave, invalidRows } = erroneousModalState;

    if (validEntriesToSave.length > 0) {
      const aggRecordsToSave = validEntriesToSave
        .map((e) => e.aggregationRecord)
        .filter((rec): rec is DivisionAggregationRecord => Boolean(rec));

      onSaveBatchAmounts(
        selectedYear,
        selectedDivisionId,
        validEntriesToSave.map(({ lineItemId, amount }) => ({ lineItemId, amount })),
        aggRecordsToSave.length > 0 ? aggRecordsToSave : undefined
      );
      setSaveSuccessMsg(
        `Saved ${validEntriesToSave.length} valid entries to database! ${invalidRows.length} unrecognized item(s) retained in table for correction.`
      );
      setTimeout(() => setSaveSuccessMsg(null), 5000);
    }

    // Retain only the invalid rows in the staged table so the user can see them and fix them
    const retained = invalidRows.map((r) => ({ ...r }));
    setStagedEntries(retained);

    setErroneousModalState({
      isOpen: false,
      invalidCount: 0,
      validCount: 0,
      invalidRows: [],
      validEntriesToSave: [],
    });
  };

  const handleCancelErroneousModal = () => {
    setErroneousModalState({
      isOpen: false,
      invalidCount: 0,
      validCount: 0,
      invalidRows: [],
      validEntriesToSave: [],
    });
  };

  const validStagedCount = useMemo(() => {
    return stagedEntries.filter((r) => !isRowLineItemInvalid(r) && r.lineItemId && r.amount.trim() !== '').length;
  }, [stagedEntries, encodableStatementLineItems]);

  const invalidStagedCount = useMemo(() => {
    return stagedEntries.filter((r) => isRowLineItemInvalid(r)).length;
  }, [stagedEntries, encodableStatementLineItems]);

  const stagedBatchTotal = useMemo(() => {
    return stagedEntries.reduce((sum, row) => {
      if (row.amount && row.amount.trim()) {
        const num = parseNumberInput(row.amount);
        if (!isNaN(num)) return sum + num;
      }
      return sum;
    }, 0);
  }, [stagedEntries]);

  const topSelectedItemDetail = useMemo(() => {
    return encodableStatementLineItems.find((i) => i.id === topSelectedItemId);
  }, [encodableStatementLineItems, topSelectedItemId]);

  const handleClearEmptyStagedRows = () => {
    setStagedEntries((prev) => prev.filter((r) => (r.lineItemId || r.rawText?.trim()) && r.amount?.trim()));
  };

  return (
    <div className="w-full space-y-5">
      <div className="w-full space-y-6">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFileUpload}
          className="hidden"
        />
      {!IS_FUNDS_APP && onSelectYear && (
        <RecentlyOpened
          divisions={divisions}
          current={{ officeId: selectedDivisionId, year: selectedYear, statement: selectedStatement }}
          onPick={(p) => {
            onSelectDivision?.(p.officeId);
            onSelectYear(p.year);
            setSelectedStatement(p.statement);
          }}
        />
      )}
      {selectedStatement === 'budget_comparison' ? (
        <div className="space-y-4">
          {uploadFeedback && (
            <div
              className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 border ${
                uploadFeedback.isError
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                  : 'bg-th-subtle text-th-text border-th-border-strong'
              }`}
            >
              {uploadFeedback.isError ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-th-text" />
              )}
              <span>{uploadFeedback.message}</span>
            </div>
          )}
          {saveSuccessMsg && (
            <div className="p-4 bg-th-subtle text-th-text border border-th-border-strong rounded-xl text-base font-bold flex items-center gap-2.5 animate-in fade-in shadow-xs">
              <CheckCircle2 className="w-5 h-5 text-th-accent-text shrink-0" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}
          <BudgetComparisonEntryTable
            key={`${selectedYear}::${selectedDivisionId}::${budgetImportRefreshKey}`}
            divisionId={selectedDivisionId}
            divisionName={currentDivision?.name || ''}
            selectedYear={selectedYear}
            dataStore={dataStore}
            onSaveBatchAmounts={(yr, divId, entries) => onSaveBatchAmounts(yr, divId, entries)}
            onDeleteAmount={onDeleteAmount}
            onNavigateToViewFS={onNavigateToViewFS}
            onUploadExcelClick={() => fileInputRef.current?.click()}
            savedDraft={budgetDraftsByKey?.[`${selectedYear}::${selectedDivisionId}`]}
            onDraftStateChange={onBudgetDraftChange}
          />
        </div>
      ) : (
      <div className="flex flex-col xl:flex-row gap-5 items-start">
      <div className="@container flex-1 min-w-0 w-full space-y-6">
      {/* Add amounts: upload an Excel file (main way) or type them in */}
      <div className="civic-card p-5 sm:p-6 space-y-4">
        {uploadFeedback && (
          <div
            className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 border ${
              uploadFeedback.isError
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                : 'bg-th-subtle text-th-text border-th-border-strong'
            }`}
          >
            {uploadFeedback.isError ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-th-text" />
            )}
            <span>{uploadFeedback.message}</span>
          </div>
        )}
        {saveSuccessMsg && (
          <div className="p-3.5 bg-th-subtle text-th-text border border-th-border-strong rounded-xl text-base font-bold flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-th-accent-text shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-tour="upload"
            className="group text-left rounded-2xl p-5 bg-th-accent text-th-accent-fg hover:bg-th-accent-hover cursor-pointer flex items-start gap-4"
          >
            <span className="p-3 rounded-xl bg-white/15 shrink-0">
              <Upload className="w-6 h-6" />
            </span>
            <span>
              <span className="block text-lg font-bold">Upload Excel</span>
              <span className="block text-sm opacity-90 mt-0.5">
                Recommended. Choose your statement file; you check it before anything is saved.
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setIsTypeAmountsOpen(true)}
            className="text-left rounded-2xl p-5 bg-th-surface border-2 border-th-border-strong hover:bg-th-subtle-hover cursor-pointer flex items-start gap-4"
          >
            <span className="p-3 rounded-xl bg-th-subtle shrink-0 text-th-accent-text">
              <Keyboard className="w-6 h-6" />
            </span>
            <span>
              <span className="block text-lg font-bold text-th-text">Type amounts</span>
              <span className="block text-sm text-th-muted mt-0.5">
                Type or fix amounts account by account, laid out like the statement.
              </span>
            </span>
          </button>
        </div>
      </div>
      {isTypeAmountsOpen && (
        <TypeAmountsModal
          statementName={TYPE_STATEMENT_NAMES[selectedStatement]}
          allLineItems={lineItems}
          items={encodableStatementLineItems}
          officeId={selectedDivisionId}
          officeName={currentDivision?.name || ''}
          year={selectedYear}
          isLocked={lockedYearsForEntry.has(selectedYear)}
          dataStore={dataStore}
          showBalanceCheck={selectedStatement === 'position'}
          onClose={() => setIsTypeAmountsOpen(false)}
          onSave={(entries, removedIds) => {
            if (entries.length > 0) onSaveBatchAmounts(selectedYear, selectedDivisionId, entries);
            removedIds.forEach((id) => onDeleteAmount(selectedYear, selectedDivisionId, id));
            setSaveSuccessMsg(
              `Saved ${entries.length + removedIds.length} change${entries.length + removedIds.length === 1 ? '' : 's'} for ${currentDivision?.name} (FY ${selectedYear}).`
            );
            setIsTypeAmountsOpen(false);
          }}
        />
      )}

      {/* Saved Balances for this Office & Fiscal Year */}
      <div className="civic-card overflow-hidden transition-colors">
        <div className="px-5 sm:px-6 py-4 border-b border-th-border bg-th-subtle/40 space-y-3.5">
          {/* Row 1: Title on Left, Primary Report Navigation CTA on Right */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
            <div className="flex-[1_1_18rem] min-w-[min(100%,18rem)]">
              <h4 className="font-display text-base sm:text-lg font-bold text-th-text flex items-center gap-2 flex-wrap">
                <FileText className="w-4 h-4 text-th-accent-text shrink-0" />
                <span>Saved for {currentDivision?.name}, FY {selectedYear}</span>
                <TipsButton heading="Saved Balances Ledger">
                  <p>
                    {showZeroBalancesInLedger
                      ? 'Currently showing all accounts including zero balances. Click "Hide Zeroes" to hide empty lines.'
                      : 'Zero-balance accounts are hidden automatically so this list stays clean. Click "Show All" to inspect every account.'}
                  </p>
                </TipsButton>
              </h4>
            </div>

            <div className="flex flex-wrap items-center gap-2">
            {onOpenDataBank && (
              <button
                type="button"
                onClick={onOpenDataBank}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-sm font-bold text-th-text bg-th-surface border border-th-border-strong hover:bg-th-subtle-hover rounded-lg cursor-pointer shrink-0"
              >
                See all in Data Bank
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateToViewFS}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-sm font-bold text-th-primary-fg bg-th-primary hover:opacity-90 rounded-lg transition-colors cursor-pointer shadow-2xs shrink-0"
            >
              <span>View Report</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
            </div>
          </div>

        </div>

        {/* Aggregated Accounts Notice Banner for Saved Division Data */}
        {ledgerAggRecords.length > 0 && (
          <div className="mx-6 mt-5 p-4 rounded-xl border-2 border-sky-300 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/40 text-sky-950 dark:text-sky-100 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <Info className="w-5 h-5 text-sky-700 dark:text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm sm:text-base font-bold">
                    Notice — Aggregated Accounts Recorded ({ledgerAggRecords.length})
                  </div>
                  <p className="text-xs sm:text-sm text-sky-900/90 dark:text-sky-200/90 mt-0.5">
                    The accounts below include consolidated sub-items saved for {currentDivision?.name} (FY {selectedYear}). Click &quot;View breakdown&quot; on any account or expand below to inspect the exact amounts.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLedgerAggBannerExpanded((prev) => !prev)}
                className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/70 border border-sky-300 dark:border-sky-700 text-xs font-bold text-sky-900 dark:text-sky-200 hover:bg-white dark:hover:bg-slate-900 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isLedgerAggBannerExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>{isLedgerAggBannerExpanded ? 'Hide Details' : 'View All Aggregated Details'}</span>
              </button>
            </div>

            {isLedgerAggBannerExpanded && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-sky-200 dark:border-sky-800/80">
                {ledgerAggRecords.map(({ item, rec }) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-white/90 dark:bg-slate-900/60 border border-sky-200 dark:border-sky-800/80 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-bold text-sky-950 dark:text-sky-100">
                      <span className="truncate">{item.name}</span>
                      <span className="font-mono shrink-0">₱ {formatAccounting(rec.totalAmount)}</span>
                    </div>
                    <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                      {rec.aggregationReason === 'duplicate_entries'
                        ? 'Aggregated from duplicate entries'
                        : rec.wasAggregated
                        ? 'This account has been aggregated'
                        : 'Parent amount already equaled sub-items'}
                    </div>
                    {rec.aggregationNote && (
                      <div className="text-[11px] text-sky-900 dark:text-sky-200 font-medium">
                        Note: {rec.aggregationNote}
                      </div>
                    )}
                    <div className="space-y-1 pt-1 border-t border-sky-100 dark:border-sky-900/60">
                      {rec.components.map((comp, idx) => (
                        <div
                          key={`${item.id}-banner-comp-${idx}`}
                          className={`flex items-center justify-between gap-2 ${
                            comp.isParentOriginal ? 'text-sky-900 dark:text-sky-200 font-semibold' : 'text-th-muted'
                          }`}
                        >
                          <span className="truncate">
                            {comp.label}
                            {comp.excelRowNumber ? ` (Row ${comp.excelRowNumber})` : ''}
                          </span>
                          <span className="font-mono font-semibold text-th-text shrink-0">₱ {formatAccounting(comp.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Cash Reconciliation Summary for Statement of Cash Flows */}
        {selectedStatement === 'cash_flows' && (
          <div className="mx-5 sm:mx-6 mt-4 border border-th-border rounded-xl bg-th-subtle/40 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-th-border flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-th-muted">
              <span className="flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 shrink-0" />
                Cash Flows Summary
              </span>
            </div>
            <div className="grid grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3 divide-y @md:divide-y-0 @md:divide-x divide-th-border text-sm">
              <div className="p-3.5">
                <div className="text-xs text-th-muted font-semibold">Net Operating</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${cashFlowsSummary.netOperating < 0 ? 'text-red-600 dark:text-red-400' : 'text-th-text'}`}>
                  {formatAccounting(cashFlowsSummary.netOperating)}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-xs text-th-muted font-semibold">Net Investing</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${cashFlowsSummary.netInvesting < 0 ? 'text-red-600 dark:text-red-400' : 'text-th-text'}`}>
                  {formatAccounting(cashFlowsSummary.netInvesting)}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-xs text-th-muted font-semibold">Net Financing</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${cashFlowsSummary.netFinancing < 0 ? 'text-red-600 dark:text-red-400' : 'text-th-text'}`}>
                  {formatAccounting(cashFlowsSummary.netFinancing)}
                </div>
              </div>
              <div className="p-3.5 border-t border-th-border">
                <div className="text-xs text-th-muted font-semibold">Increase / (Decrease)</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${cashFlowsSummary.netIncreaseDecrease < 0 ? 'text-red-600 dark:text-red-400' : 'text-th-text'}`}>
                  {formatAccounting(cashFlowsSummary.netIncreaseDecrease)}
                </div>
              </div>
              <div className="p-3.5 border-t border-th-border">
                <div className="text-xs text-th-muted font-semibold flex items-center justify-between gap-2">
                  <span>Cash, Jan 1</span>
                  {selectedYear === '2024' && !isEditingJan1_2024 && (
                    <button
                      type="button"
                      onClick={handleStartEditJan1_2024}
                      className="text-xs font-bold text-th-accent-text hover:underline cursor-pointer"
                    >
                      Adjust
                    </button>
                  )}
                </div>
                {selectedYear === '2024' && isEditingJan1_2024 ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={jan1_2024Input}
                      onChange={(e) => setJan1_2024Input(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveJan1_2024();
                        } else if (e.key === 'Escape') {
                          setIsEditingJan1_2024(false);
                        }
                      }}
                      placeholder="0.00"
                      autoFocus
                      className="w-full px-2.5 py-1 text-sm font-mono font-bold bg-th-input border border-th-accent rounded-md text-th-text focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={handleSaveJan1_2024}
                      className="p-1.5 rounded-md bg-th-accent hover:bg-th-accent-hover text-th-accent-fg cursor-pointer"
                      title="Save January 1, 2024 balance"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingJan1_2024(false)}
                      className="p-1.5 rounded-md bg-th-subtle hover:bg-th-subtle-hover text-th-text cursor-pointer"
                      title="Cancel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="text-base font-bold font-mono tabular-nums mt-0.5 text-th-text">
                    {formatAccounting(
                      currentDbEntries['cf-sum-beg-cash'] !== undefined
                        ? currentDbEntries['cf-sum-beg-cash']
                        : cashFlowsSummary.january1Cash
                    )}
                  </div>
                )}
              </div>
              <div className="p-3.5 border-t border-th-border bg-emerald-50/60 dark:bg-emerald-950/30">
                <div className="text-xs text-emerald-800 dark:text-emerald-300 font-bold">
                  Cash, Dec 31
                </div>
                <div className="text-base font-extrabold font-mono tabular-nums mt-0.5 text-emerald-900 dark:text-emerald-200">
                  {formatAccounting(currentDbEntries['cf-sum-end-cash'] !== undefined ? currentDbEntries['cf-sum-end-cash'] : cashFlowsSummary.december31Cash)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reconciliation Summary for Statement of Changes in Net Assets/Equity */}
        {selectedStatement === 'net_assets' && (
          <div className="mx-5 sm:mx-6 mt-4 border border-th-border rounded-xl bg-th-subtle/40 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-th-border flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-th-muted">
              <span className="flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 shrink-0" />
                Net Assets Summary
              </span>
            </div>
            <div className="grid grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-5 divide-y @2xl:divide-y-0 @2xl:divide-x divide-th-border text-sm">
              <div className="p-3.5">
                <div className="text-xs text-th-muted font-semibold flex items-center justify-between gap-2">
                  <span>Jan 1 Balance</span>
                  {selectedYear === '2024' && !isEditingJan1_2024 && (
                    <button
                      type="button"
                      onClick={handleStartEditJan1_2024}
                      className="text-xs font-bold text-th-accent-text hover:underline cursor-pointer"
                    >
                      Adjust
                    </button>
                  )}
                </div>
                {selectedYear === '2024' && isEditingJan1_2024 ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={jan1_2024Input}
                      onChange={(e) => setJan1_2024Input(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveJan1_2024();
                        } else if (e.key === 'Escape') {
                          setIsEditingJan1_2024(false);
                        }
                      }}
                      placeholder="0.00"
                      autoFocus
                      className="w-full px-2.5 py-1 text-sm font-mono font-bold bg-th-input border border-th-accent rounded-md text-th-text focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={handleSaveJan1_2024}
                      className="p-1.5 rounded-md bg-th-accent hover:bg-th-accent-hover text-th-accent-fg cursor-pointer"
                      title="Save January 1, 2024 balance"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingJan1_2024(false)}
                      className="p-1.5 rounded-md bg-th-subtle hover:bg-th-subtle-hover text-th-text cursor-pointer"
                      title="Cancel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="text-base font-bold font-mono tabular-nums mt-0.5 text-th-text">
                    {formatAccounting(
                      currentDbEntries['na-beg-balance'] !== undefined
                        ? currentDbEntries['na-beg-balance']
                        : netAssetsSummary.january1Balance
                    )}
                  </div>
                )}
              </div>

              <div className="p-3.5">
                <div className="text-xs text-th-muted font-semibold">Beg. Adjustments</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${netAssetsSummary.totalBeginningAdjustments < 0 ? 'text-red-600 dark:text-red-400' : 'text-th-text'}`}>
                  {formatAccounting(netAssetsSummary.totalBeginningAdjustments)}
                </div>
              </div>

              <div className="p-3.5">
                <div className="text-xs text-th-muted font-semibold">Restated Balance</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${netAssetsSummary.restatedBalance < 0 ? 'text-red-600 dark:text-red-400' : 'text-th-text'}`}>
                  {formatAccounting(netAssetsSummary.restatedBalance)}
                </div>
              </div>

              <div className="p-3.5">
                <div className="text-xs text-th-muted font-semibold">CY Changes</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${netAssetsSummary.totalCalendarYearChanges < 0 ? 'text-red-600 dark:text-red-400' : 'text-th-text'}`}>
                  {formatAccounting(netAssetsSummary.totalCalendarYearChanges)}
                </div>
              </div>

              <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/30">
                <div className="text-xs text-emerald-800 dark:text-emerald-300 font-bold">
                  Balance at Dec 31
                </div>
                <div className={`text-base font-extrabold font-mono tabular-nums mt-0.5 ${netAssetsSummary.december31Balance < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-900 dark:text-emerald-200'}`}>
                  {formatAccounting(netAssetsSummary.december31Balance)}
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
      </div>
      </div>
      )}

      {/* Confirmation Modal: Delete All / Reset to Zero */}
      <ConfirmModal
        isOpen={isDeleteAllConfirmOpen}
        title="Reset All Balances to Zero?"
        message={`Are you sure you want to reset all accounts for ${currentDivision?.name} in fiscal year ${selectedYear} back to zero? All line items will be retained with zero balances so you can manually enter new amounts.`}
        confirmLabel="Yes, Reset to Zero"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          const allEntries = Object.entries((dataStore[selectedYear]?.[selectedDivisionId] || {}))
            .filter(([, amt]) => amt !== 0)
            .map(([lineItemId, amount]) => ({ lineItemId, amount }));
          if (allEntries.length > 0) {
            setDeletedHistory((prev) => [
              ...prev,
              { year: selectedYear, divisionId: selectedDivisionId, entries: allEntries },
            ]);
          }
          onDeleteAllDivisionAmounts(selectedYear, selectedDivisionId);
          setIsDeleteAllConfirmOpen(false);
          setSaveSuccessMsg(`Reset all balances to zero for ${currentDivision?.name} (FY ${selectedYear}).`);
          setTimeout(() => setSaveSuccessMsg(null), 4000);
        }}
        onCancel={() => setIsDeleteAllConfirmOpen(false)}
      />

      {/* Confirmation Modal: Discard Staging */}
      <ConfirmModal
        isOpen={isDiscardConfirmOpen}
        title="Clear Entry Form?"
        message="Are you sure you want to clear currently staged rows in the form? Unsaved values will be cleared."
        confirmLabel="Yes, Clear Form"
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={() => {
          setStagedEntries([]);
          setIsDiscardConfirmOpen(false);
        }}
        onCancel={() => setIsDiscardConfirmOpen(false)}
      />

      {/* Prompt Modal: Option to save all except the line items that are highlighted red / erroneous */}
      {erroneousModalState.isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150 anim-overlay">
          <div className="anim-pop bg-th-surface border-2 border-th-border-strong rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400 rounded-xl shrink-0">
                <AlertCircle className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-th-text">
                  Unrecognized Line Items ({erroneousModalState.invalidCount})
                </h3>
                <p className="text-sm font-medium text-th-muted">
                  {erroneousModalState.invalidCount} line item(s) highlighted in red do not exist in the official line items database.
                </p>
              </div>
            </div>

            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-800 rounded-xl text-sm text-amber-900 dark:text-amber-200 space-y-1.5 font-medium">
              <p className="font-bold text-base">
                Direct saving is disabled because unrecognized line items cannot be recorded to the Financial Statement.
              </p>
              <p className="text-sm leading-relaxed text-amber-800 dark:text-amber-300">
                You can save all the valid line items right now. The red erroneous items will remain in the table for you to adjust or remove.
              </p>
            </div>

            {/* List of erroneous rows */}
            <div className="max-h-48 overflow-y-auto space-y-2 border-2 border-th-border-strong rounded-xl p-3 bg-th-subtle">
              <div className="text-xs uppercase font-bold text-th-muted px-1">
                Erroneous Items (Not in Database):
              </div>
              {erroneousModalState.invalidRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between text-sm px-3 py-2 bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-900/80 rounded-lg text-red-900 dark:text-red-200 font-medium"
                >
                  <span className="font-bold truncate mr-2">
                    {row.rawText?.trim() || `(Empty Line Item, Row #${idx + 1})`}
                  </span>
                  <span className="font-mono text-red-800 dark:text-red-300 font-bold shrink-0">
                    {row.amount ? `₱ ${row.amount}` : '₱ 0.00'}
                  </span>
                </div>
              ))}
            </div>

            {/* Summary Counters */}
            <div className="flex items-center justify-between text-sm px-1 text-th-text font-semibold">
              <span>Valid items to be saved: <strong className="text-th-text text-base font-bold">{erroneousModalState.validCount}</strong></span>
              <span>Erroneous items to exclude: <strong className="text-red-700 dark:text-red-400 text-base">{erroneousModalState.invalidCount}</strong></span>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-3 border-t-2 border-th-border">
              <button
                type="button"
                onClick={handleCancelErroneousModal}
                className="px-4 py-2.5 text-sm font-bold text-th-text bg-th-subtle border-2 border-th-border-strong hover:bg-th-subtle-hover rounded-xl transition-colors cursor-pointer"
              >
                Cancel & Fix Entries
              </button>

              <button
                type="button"
                disabled={erroneousModalState.validCount === 0}
                onClick={handleSaveValidExceptErroneous}
                className="px-5 py-2.5 text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-5 h-5" />
                <span>Save All Except Erroneous ({erroneousModalState.validCount})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(pendingDeleteRecordedItem)}
        title="Delete Recorded Balance"
        message={`Are you sure you want to delete "${pendingDeleteRecordedItem?.name}" for ${currentDivision?.name} (FY ${selectedYear})?`}
        confirmLabel="Delete Balance"
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteRecordedItem) {
            const amt = (dataStore[selectedYear]?.[selectedDivisionId] || {})[pendingDeleteRecordedItem.id] || 0;
            if (amt !== 0) {
              setDeletedHistory((prev) => [
                ...prev,
                { year: selectedYear, divisionId: selectedDivisionId, entries: [{ lineItemId: pendingDeleteRecordedItem.id, amount: amt }] },
              ]);
            }
            onDeleteAmount(selectedYear, selectedDivisionId, pendingDeleteRecordedItem.id);
            setSelectedRecordedIds((prev) => prev.filter((id) => id !== pendingDeleteRecordedItem.id));
            setPendingDeleteRecordedItem(null);
          }
        }}
        onCancel={() => setPendingDeleteRecordedItem(null)}
      />

      <ConfirmModal
        isOpen={pendingDeleteSelectedRecorded}
        title="Delete Selected Balances"
        message={`Are you sure you want to delete ${selectedRecordedIds.length} selected line item${selectedRecordedIds.length === 1 ? '' : 's'} for ${currentDivision?.name} (FY ${selectedYear})?`}
        confirmLabel={`Delete ${selectedRecordedIds.length} Selected`}
        variant="danger"
        onConfirm={() => {
          const entriesToRestore = selectedRecordedIds
            .map((id) => ({ lineItemId: id, amount: (dataStore[selectedYear]?.[selectedDivisionId] || {})[id] || 0 }))
            .filter((e) => e.amount !== 0);
          if (entriesToRestore.length > 0) {
            setDeletedHistory((prev) => [
              ...prev,
              { year: selectedYear, divisionId: selectedDivisionId, entries: entriesToRestore },
            ]);
          }
          selectedRecordedIds.forEach((id) => {
            onDeleteAmount(selectedYear, selectedDivisionId, id);
          });
          setIsSelectMultipleMode(false);
          setSelectedRecordedIds([]);
          setPendingDeleteSelectedRecorded(false);
        }}
        onCancel={() => setPendingDeleteSelectedRecorded(false)}
      />

      {/* Confirmation Alarm: Adjusting FY 2024 Beginning Balance (Cash Flows & Net Assets/Equity) */}
      <ConfirmModal
        isOpen={pendingConfirmJan1_2024 !== null}
        title="Confirm FY 2024 Beginning Balance Change"
        message={
          pendingConfirmJan1_2024
            ? `Are you sure you want to change "${pendingConfirmJan1_2024.accountName}" for ${currentDivision?.name} (FY 2024) from ₱${formatAccounting(pendingConfirmJan1_2024.previousAmount, false)} to ₱${formatAccounting(pendingConfirmJan1_2024.newAmount, false)}? This opening balance directly affects FY 2024 ending balances and carries forward to subsequent years.`
            : ''
        }
        confirmLabel="Yes, Save Change"
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={() => {
          if (pendingConfirmJan1_2024) {
            onSaveBatchAmounts('2024', selectedDivisionId, [
              { lineItemId: pendingConfirmJan1_2024.lineItemId, amount: pendingConfirmJan1_2024.newAmount },
            ]);
            setSaveSuccessMsg(
              `Updated ${pendingConfirmJan1_2024.accountName} for ${currentDivision?.name} (FY 2024) to ₱${formatAccounting(pendingConfirmJan1_2024.newAmount, false)}.`
            );
            setTimeout(() => setSaveSuccessMsg(null), 4000);
            setPendingConfirmJan1_2024(null);
            setIsEditingJan1_2024(false);
          }
        }}
        onCancel={() => setPendingConfirmJan1_2024(null)}
      />

      {sameFileAsk && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4 no-print">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="same-file-title"
            className="w-full max-w-md rounded-xl border border-th-border bg-th-surface p-5 shadow-2xl"
          >
            <h2 id="same-file-title" className="text-lg font-bold text-th-text">
              This file was uploaded before
            </h2>
            <p className="mt-2 text-base text-th-text leading-relaxed">
              The same file{sameFileAsk.record.fileName ? ` (${sameFileAsk.record.fileName})` : ''} was already
              saved for <strong>{sameFileAsk.record.officeName}</strong> on{' '}
              {new Date(sameFileAsk.record.savedAt).toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
              .
            </p>
            <p className="mt-2 text-sm text-th-muted">
              Opening it again is fine if you mean to. Nothing is saved until you press Save in the review.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setSameFileAsk(null)}
                className="px-4 py-2 rounded-lg border border-th-border text-th-text font-semibold hover:bg-th-hover"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const go = sameFileAsk.open;
                  setSameFileAsk(null);
                  go();
                }}
                className="px-4 py-2 rounded-lg bg-th-accent text-white font-semibold hover:opacity-90"
              >
                Review it again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Multi-Sheet Financial Statement Excel/CSV Preview & Mapping Modal */}
      <ExcelPositionImportModal
        isOpen={positionImportModal.isOpen}
        statementType={selectedStatement}
        workbook={positionImportModal.workbook}
        fileName={positionImportModal.fileName}
        divisions={divisions}
        divisionId={selectedDivisionId}
        divisionName={currentDivision?.name || 'Selected Division'}
        selectedYear={selectedYear}
        dataStore={dataStore}
        encodableItems={excelImportEncodableItems}
        allLineItems={lineItems}
        onAddLineItem={onAddLineItem}
        onClose={() =>
          setPositionImportModal({ isOpen: false, workbook: null, fileName: '' })
        }
        onStageToBatch={(targetYear, entries, targetStatement, targetDivisionId) => {
          const effectiveDivisionId = targetDivisionId || selectedDivisionId;
          const effectiveDivName =
            divisions.find((d) => d.id === effectiveDivisionId)?.name ||
            currentDivision?.name ||
            effectiveDivisionId;
          const effectiveStmt: FinancialStatementType =
            (targetStatement as FinancialStatementType | undefined) || selectedStatement;
          const targetBatchKey = `${selectedYear}::${effectiveDivisionId}::${effectiveStmt}`;
          const importedEntries: StagedEntry[] = entries.map((entry, idx) => ({
            id: `import-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            lineItemId: entry.lineItemId,
            rawText: entry.rawText,
            amount: entry.amount,
            aggregationRecord: entry.aggregationRecord,
          }));
          setStagedBatchesMap((prevMap) => {
            const currRows = prevMap[targetBatchKey] ?? [];
            const nonBlankPrev = currRows.filter(
              (r) => r.lineItemId || r.rawText?.trim() || r.amount?.trim()
            );
            const nextRows = [...nonBlankPrev, ...importedEntries];
            if (nextRows.length === 0) return prevMap;
            return {
              ...prevMap,
              [targetBatchKey]: nextRows,
            };
          });
          if (effectiveDivisionId !== selectedDivisionId) {
            onSelectDivision?.(effectiveDivisionId);
          }
          if (effectiveStmt !== selectedStatement) {
            setSelectedStatement(effectiveStmt);
          }
          const matchedCount = importedEntries.filter((e) => Boolean(e.lineItemId)).length;
          const unmatchedCount = importedEntries.length - matchedCount;
          const stmtLabel = STATEMENT_DISPLAY_NAMES[effectiveStmt] || effectiveStmt;
          const yearNote =
            targetYear !== selectedYear
              ? ` (Note: extracted from FY ${targetYear} column — active workspace is FY ${selectedYear})`
              : '';
          setUploadFeedback({
            message: `Loaded ${importedEntries.length} row${importedEntries.length === 1 ? '' : 's'} into ${stmtLabel} for ${effectiveDivName} (${matchedCount} matched, ${unmatchedCount} need review)${yearNote}.`,
            isError: false,
          });
          setTimeout(() => setUploadFeedback(null), 8000);
        }}
        onSaveYearsDirectly={(savesByYear, unmatchedToStage, targetStatement, targetDivisionId) => {
          if (!IS_FUNDS_APP && positionImportModal.hash) {
            const officeId = targetDivisionId || selectedDivisionId;
            rememberUploadedFile({
              hash: positionImportModal.hash,
              fileName: positionImportModal.fileName,
              officeName: divisions.find((d) => d.id === officeId)?.name || officeId,
            });
          }
          const effectiveDivisionId = targetDivisionId || selectedDivisionId;
          const effectiveDivName =
            divisions.find((d) => d.id === effectiveDivisionId)?.name ||
            currentDivision?.name ||
            effectiveDivisionId;
          const effectiveStmt: FinancialStatementType =
            (targetStatement as FinancialStatementType | undefined) || selectedStatement;
          let totalSaved = 0;
          const yearSummaries: string[] = [];
          savesByYear.forEach(({ year, entries, aggregationRecords }) => {
            if (entries.length > 0) {
              onSaveBatchAmounts(year, effectiveDivisionId, entries, aggregationRecords);
              totalSaved += entries.length;
              yearSummaries.push(`FY ${year} (${entries.length})`);
            }
          });

          if (unmatchedToStage && unmatchedToStage.length > 0 && effectiveStmt !== 'budget_comparison') {
            const targetBatchKey = `${selectedYear}::${effectiveDivisionId}::${effectiveStmt}`;
            const stagedUnmatched: StagedEntry[] = unmatchedToStage.map((entry, idx) => ({
              id: `import-unmatched-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              lineItemId: '',
              rawText: entry.rawText,
              amount: entry.amount,
            }));
            setStagedBatchesMap((prevMap) => {
              const currRows = prevMap[targetBatchKey] ?? [];
              const nonBlankPrev = currRows.filter(
                (r) => r.lineItemId || r.rawText?.trim() || r.amount?.trim()
              );
              return {
                ...prevMap,
                [targetBatchKey]: [...nonBlankPrev, ...stagedUnmatched],
              };
            });
          }

          if (effectiveDivisionId !== selectedDivisionId) {
            skipNextSaveMsgClearRef.current = true;
            onSelectDivision?.(effectiveDivisionId);
          }

          if (totalSaved > 0) {
            const extraUnmatched =
              unmatchedToStage && unmatchedToStage.length > 0
                ? ` ${unmatchedToStage.length} unmatched item(s) loaded into Batch Table for manual selection.`
                : '';
            setSaveSuccessMsg(
              `Imported & saved ${STATEMENT_DISPLAY_NAMES[effectiveStmt]} for ${effectiveDivName}: ${yearSummaries.join(', ')}.${extraUnmatched}`
            );
            setTimeout(() => setSaveSuccessMsg(null), 6000);
          }
        }}
        onSaveMultiStatementWorkbook={(items: MultiStatementSaveItem[], unmatchedByStatement, targetDivisionId) => {
          if (!IS_FUNDS_APP && positionImportModal.hash) {
            const officeId = targetDivisionId || selectedDivisionId;
            rememberUploadedFile({
              hash: positionImportModal.hash,
              fileName: positionImportModal.fileName,
              officeName: divisions.find((d) => d.id === officeId)?.name || officeId,
            });
          }
          const effectiveDivisionId = targetDivisionId || selectedDivisionId;
          const effectiveDivName =
            divisions.find((d) => d.id === effectiveDivisionId)?.name ||
            currentDivision?.name ||
            effectiveDivisionId;
          let totalSaved = 0;
          const statementSummaries = new Map<string, string[]>();
          let touchedBudgetComparison = false;

          items.forEach((item) => {
            if (item.entries.length > 0) {
              onSaveBatchAmounts(
                item.year,
                effectiveDivisionId,
                item.entries,
                item.aggregationRecords
              );
              totalSaved += item.entries.length;
              const stmtName = STATEMENT_DISPLAY_NAMES[item.statementType];
              const list = statementSummaries.get(stmtName) || [];
              list.push(`FY ${item.year}: ${item.entries.length}`);
              statementSummaries.set(stmtName, list);
            }

            if (item.statementType === 'budget_comparison') {
              touchedBudgetComparison = true;
              if (item.budgetNotes && Object.keys(item.budgetNotes).length > 0) {
                const existingNotes = loadBudgetComparisonNotes(item.year, effectiveDivisionId);
                saveBudgetComparisonNotes(item.year, effectiveDivisionId, {
                  ...existingNotes,
                  ...item.budgetNotes,
                });
              }
              onBudgetDraftChange?.(`${item.year}::${effectiveDivisionId}`, null);
            }
          });

          if (touchedBudgetComparison) {
            setBudgetImportRefreshKey((prev) => prev + 1);
          }

          let totalUnmatched = 0;
          if (unmatchedByStatement) {
            setStagedBatchesMap((prevMap) => {
              let nextMap = prevMap;
              (Object.keys(unmatchedByStatement) as FinancialStatementType[]).forEach((stmt) => {
                if (stmt === 'budget_comparison') return;
                const list = unmatchedByStatement[stmt];
                if (!list || list.length === 0) return;
                totalUnmatched += list.length;
                const targetBatchKey = `${selectedYear}::${effectiveDivisionId}::${stmt}`;
                const currRows = nextMap[targetBatchKey] ?? [];
                const nonBlankPrev = currRows.filter(
                  (r) => r.lineItemId || r.rawText?.trim() || r.amount?.trim()
                );
                const stagedUnmatched: StagedEntry[] = list.map((entry, idx) => ({
                  id: `import-unmatched-${Date.now()}-${stmt}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                  lineItemId: '',
                  rawText: entry.rawText,
                  amount: entry.amount,
                }));
                nextMap = {
                  ...nextMap,
                  [targetBatchKey]: [...nonBlankPrev, ...stagedUnmatched],
                };
              });
              return nextMap;
            });
          }

          if (effectiveDivisionId !== selectedDivisionId) {
            skipNextSaveMsgClearRef.current = true;
            onSelectDivision?.(effectiveDivisionId);
          }

          if (totalSaved > 0 || touchedBudgetComparison) {
            const parts: string[] = [];
            statementSummaries.forEach((yrList, stmtName) => {
              parts.push(`${stmtName} (${yrList.join(', ')})`);
            });
            const extraUnmatched =
              totalUnmatched > 0
                ? ` ${totalUnmatched} unmatched item(s) staged into their respective Batch Tables for review.`
                : '';
            setSaveSuccessMsg(
              `Imported & saved for ${effectiveDivName}: ${parts.join(' · ')}.${extraUnmatched}`
            );
            setTimeout(() => setSaveSuccessMsg(null), 8000);
          }
        }}
      />
      </div>
    </div>
  );
};
