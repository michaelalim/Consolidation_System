/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createPortal } from 'react-dom';
import { IS_FUNDS_APP, W, tw } from './appVariant';
import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { diffStores, recordHistory, trimHistoryForSpace } from './utils/changeHistory';
import { StatusBoardView } from './components/StatusBoardView';
import { YearChangesView } from './components/YearChangesView';
import { markSaved, markSaveFailed } from './utils/saveStatus';
import { WelcomeTour } from './components/WelcomeTour';
import { DownloadNotice } from './components/DownloadNotice';
import { BackupReminder } from './components/BackupReminder';
import { SaveFailedWindow } from './components/SaveFailedWindow';
import { OtherTabNotice } from './components/OtherTabNotice';
import { UndoBar } from './components/UndoBar';
import { UpdateNotice } from './components/UpdateNotice';
import { readLockedYears } from './utils/lockedYears';
import { RidgeHero } from './components/RidgeHero';
import {
  BudgetComparisonDraft,
  Division,
  LineItemDefinition,
  FinancialDataStore,
  DivisionAggregationRecord,
  AggregationMetadataStore,
  HierarchyMetaStore,
  HierarchyNodeUpdate,
} from './types/fs';
import {
  DEFAULT_HIERARCHY_META,
  getGroupMetaKey,
  getSectionMetaKey,
  getSubgroupMetaKey,
  getSubsectionMetaKey,
} from './utils/hierarchyMeta';
import { INITIAL_DIVISIONS, inOfficialOrder } from './data/defaultDivisions';
import {
  DEFAULT_LINE_ITEMS,
  DEFAULT_PERFORMANCE_LINE_ITEMS,
  DEFAULT_CASH_FLOWS_LINE_ITEMS,
  DEFAULT_NET_ASSETS_LINE_ITEMS,
  DEFAULT_BUDGET_COMPARISON_LINE_ITEMS,
  AGGREGATED_ACCUMULATED_DEPRECIATION_ITEM,
} from './data/defaultLineItems';
import { BENCHMARK_FINANCIAL_DATA } from './data/benchmarkData';
import { buildCrossStatementAuditReport } from './utils/auditChecks';
import { YEAR_RANGE, getDefaultFiscalYear } from './utils/yearUtils';
import { ActiveTab } from './components/Navbar';
import { SidebarNav, PAGE_INFO, STATEMENT_CARDS, CHECK_INFO, isCheckTab } from './components/SidebarNav';
import { CheckCompareTabs } from './components/CheckCompareTabs';
import { ShortcutsCard } from './components/ShortcutsCard';
import { AmountReadout } from './components/AmountReadout';
import { rememberRecent } from './components/RecentlyOpened';
import { NotesView } from './components/NotesView';
import { CONSOLIDATED_SCOPE } from './utils/lineNotes';
import { TopContextBar } from './components/TopContextBar';
import { usePageHistory } from './hooks/usePageHistory';
import { StatementSwitcherBar } from './components/StatementSwitcherBar';
import { AccountingAuditDrawer } from './components/AccountingAuditDrawer';
import { FinancialStatementType } from './components/FinancialStatementSidebar';
import type { OptionsSubTab } from './components/OptionsView';
import { ConfirmModal } from './components/ConfirmModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { X, CheckCircle2 } from 'lucide-react';

// Workspace views are code-split so each tab's code (and heavy deps such as
// xlsx) is only downloaded when that tab is first opened.
const DataEntryForm = lazy(() =>
  import('./components/DataEntryForm').then((m) => ({ default: m.DataEntryForm }))
);
const DivisionalFSView = lazy(() =>
  import('./components/DivisionalFSView').then((m) => ({ default: m.DivisionalFSView }))
);
const ConsolidatedFSView = lazy(() =>
  import('./components/ConsolidatedFSView').then((m) => ({ default: m.ConsolidatedFSView }))
);
const ConsolidatedMatrixView = lazy(() =>
  import('./components/ConsolidatedMatrixView').then((m) => ({ default: m.ConsolidatedMatrixView }))
);
const OptionsView = lazy(() =>
  import('./components/OptionsView').then((m) => ({ default: m.OptionsView }))
);
const HowToInstallView = lazy(() =>
  import('./components/HowToInstallView').then((m) => ({ default: m.HowToInstallView }))
);
const AboutView = lazy(() =>
  import('./components/AboutView').then((m) => ({ default: m.AboutView }))
);

const ViewLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500 print:hidden"
  >
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
    Loading…
  </div>
);

const LOCAL_STORAGE_KEY_DATA = 'deped_ro6_fs_data_v1';
const LOCAL_STORAGE_KEY_DIVISIONS = 'deped_ro6_divisions_v1';
const LOCAL_STORAGE_KEY_LINE_ITEMS = 'deped_ro6_line_items_v1';
const LOCAL_STORAGE_KEY_DEFAULT_DATA_CLEARED = 'deped_ro6_default_data_removed_v1';
const LOCAL_STORAGE_KEY_SEMI_EXP_MIGRATED = 'deped_ro6_semi_exp_inventory_consumption_v1';
const LOCAL_STORAGE_KEY_PERF_LINE_ITEMS_V2 = 'deped_ro6_perf_line_items_hierarchy_v2';
const LOCAL_STORAGE_KEY_CASH_FLOWS_LINE_ITEMS_V2 = 'deped_ro6_cash_flows_line_items_v2';
const LOCAL_STORAGE_KEY_CASH_INV_REC_UACS_V6 = 'deped_ro6_cash_inv_rec_uacs_items_v6';
const LOCAL_STORAGE_KEY_INVENTORIES_UACS_V7 = 'deped_ro6_inventories_uacs_items_v7';
const LOCAL_STORAGE_KEY_INVENTORIES_UACS_V8 = 'deped_ro6_inventories_uacs_items_v8';
const LOCAL_STORAGE_KEY_INV_PPE_UACS_V9 = 'deped_ro6_inv_ppe_uacs_items_v9';
const LOCAL_STORAGE_KEY_PPE_INFRA_UACS_V10 = 'deped_ro6_ppe_infra_uacs_items_v10';
const LOCAL_STORAGE_KEY_PPE_BLDG_MACH_UACS_V11 = 'deped_ro6_ppe_bldg_mach_uacs_items_v11';
const LOCAL_STORAGE_KEY_PPE_MACH_TRANS_UACS_V12 = 'deped_ro6_ppe_mach_trans_uacs_items_v12';
const LOCAL_STORAGE_KEY_PPE_TRANS_FURN_LEASE_UACS_V13 = 'deped_ro6_ppe_trans_furn_lease_uacs_items_v13';
const LOCAL_STORAGE_KEY_PPE_LEASE_HERITAGE_SC_UACS_V14 = 'deped_ro6_ppe_lease_heritage_sc_uacs_items_v14';
const LOCAL_STORAGE_KEY_PPE_SC_BEARER_CIP_UACS_V15 = 'deped_ro6_ppe_sc_bearer_cip_uacs_items_v15';
const LOCAL_STORAGE_KEY_INTANGIBLE_ADV_PREP_UACS_V16 = 'deped_ro6_intangible_adv_prep_uacs_items_v16';
const LOCAL_STORAGE_KEY_OTHER_ASSETS_LIAB_PAYABLES_V17 = 'deped_ro6_other_assets_liab_payables_v17';
const LOCAL_STORAGE_KEY_LIAB_LOANS_IAP_INTRA_UACS_V18 = 'deped_ro6_liab_loans_iap_intra_uacs_v18';
const LOCAL_STORAGE_KEY_LIAB_TRUST_DEFERRED_EQUITY_UACS_V19 = 'deped_ro6_liab_trust_deferred_equity_uacs_v19';
const LOCAL_STORAGE_KEY_EQUITY_UNREALIZED_PERF_TAX_UACS_V20 = 'deped_ro6_equity_unrealized_perf_tax_uacs_v20';
const LOCAL_STORAGE_KEY_PERF_TAX_GOODS_OTHERS_UACS_V21 = 'deped_ro6_perf_tax_goods_others_uacs_v21';
const LOCAL_STORAGE_KEY_PERF_TAX_FP_SERVICE_UACS_V22 = 'deped_ro6_perf_tax_fp_service_uacs_v22';
const LOCAL_STORAGE_KEY_PERF_SERVICE_BUSINESS_UACS_V23 = 'deped_ro6_perf_service_business_uacs_v23';
const LOCAL_STORAGE_KEY_PERF_BUSINESS_INCOME_UACS_V24 = 'deped_ro6_perf_business_income_uacs_v24';
const LOCAL_STORAGE_KEY_PERF_ASSIST_SHARES_GAINS_UACS_V25 = 'deped_ro6_perf_assist_shares_gains_uacs_v25';
const LOCAL_STORAGE_KEY_PERF_GAINS_NONOP_PS_UACS_V26 = 'deped_ro6_perf_gains_nonop_ps_uacs_v26';
const LOCAL_STORAGE_KEY_ACC_IMP_AQUACULTURE_ID_FIX_V27 = 'deped_ro6_acc_imp_aquaculture_id_fix_v27';
const LOCAL_STORAGE_KEY_OTHER_PPE_BIOLOGICAL_UACS_V28 = 'deped_ro6_other_ppe_biological_uacs_v28';
const LOCAL_STORAGE_KEY_PERF_PS_OTHER_COMP_UACS_V27 = 'deped_ro6_perf_ps_other_comp_uacs_v27';
const LOCAL_STORAGE_KEY_PERF_PS_OTHER_COMP_UACS_V28 = 'deped_ro6_perf_ps_other_comp_uacs_v28';
const LOCAL_STORAGE_KEY_PERF_PS_MOOE_UACS_V29 = 'deped_ro6_perf_ps_mooe_uacs_v29';
const LOCAL_STORAGE_KEY_PERF_MOOE_FIN_DEPR_UACS_V30 = 'deped_ro6_perf_mooe_fin_depr_uacs_v30';
const LOCAL_STORAGE_KEY_PERF_NONCASH_LOSSES_UACS_V31 = 'deped_ro6_perf_noncash_losses_uacs_v31';
const LOCAL_STORAGE_KEY_REFORESTATION_UACS_V32 = 'deped_ro6_reforestation_uacs_v32';
const LOCAL_STORAGE_KEY_SELECTED_DIVISION = 'deped_ro6_selected_division_v1';
const LOCAL_STORAGE_KEY_SELECTED_YEAR = 'deped_ro6_selected_year_v1';
const LOCAL_STORAGE_KEY_AGGREGATION_METADATA = 'deped_ro6_aggregation_metadata_v1';
const LOCAL_STORAGE_KEY_HIERARCHY_META = 'deped_ro6_hierarchy_meta_v1';
const LOCAL_STORAGE_KEY_CASH_UACS_META_V2 = 'deped_ro6_cash_uacs_meta_v2';
const SESSION_STORAGE_KEY_YEAR = 'deped_ro6_selected_year_session_v1';
const SESSION_STORAGE_KEY_STATEMENT = 'deped_ro6_selected_statement_session_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('entry');
  const [selectedStatement, setSelectedStatement] = useState<FinancialStatementType>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY_STATEMENT);
      if (
        saved === 'position' ||
        saved === 'performance' ||
        saved === 'cash_flows' ||
        saved === 'net_assets' ||
        saved === 'budget_comparison'
      ) {
        return saved;
      }
    } catch {
      // fallback
    }
    return 'position';
  });
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isAuditPinned, setIsAuditPinned] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [optionsSubTab, setOptionsSubTab] = useState<OptionsSubTab>('databank');

  const handleNavigateToOptions = (subTab: OptionsSubTab = 'lineItems') => {
    setOptionsSubTab(subTab);
    setActiveTab('options');
  };

  // Divisions State
  const [divisions, setDivisions] = useState<Division[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_DIVISIONS);
      if (saved) {
        const parsed: Division[] = JSON.parse(saved);
        const validIds = new Set(INITIAL_DIVISIONS.map((d) => d.id));
        const cleaned = parsed.filter((d) => validIds.has(d.id) || !d.isDefault);
        return cleaned.length > 0 ? inOfficialOrder(cleaned) : INITIAL_DIVISIONS;
      }
    } catch {
      // fallback
    }
    return INITIAL_DIVISIONS;
  });

  // Selected Division: Restore last cached Office across refreshes and browser restarts
  const [selectedDivisionId, setSelectedDivisionId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_SELECTED_DIVISION);
      if (saved && divisions.some((d) => d.id === saved)) {
        return saved;
      }
    } catch {
      // fallback
    }
    const hasIloiloCity = divisions.some((d) => d.id === 'iloilo-city-div');
    return hasIloiloCity ? 'iloilo-city-div' : (divisions[0]?.id || INITIAL_DIVISIONS[0].id);
  });

  // Selected Fiscal Year: Restore last cached Fiscal Year across refreshes and browser restarts
  const [selectedYear, setSelectedYear] = useState<string>(() => {
    try {
      const savedLocal = localStorage.getItem(LOCAL_STORAGE_KEY_SELECTED_YEAR);
      if (savedLocal && YEAR_RANGE.includes(savedLocal)) {
        return savedLocal;
      }
      const savedSession = sessionStorage.getItem(SESSION_STORAGE_KEY_YEAR);
      if (savedSession && YEAR_RANGE.includes(savedSession)) {
        return savedSession;
      }
    } catch {
      // fallback
    }
    return getDefaultFiscalYear();
  });

  // Line Items State
  const [lineItems, setLineItems] = useState<LineItemDefinition[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_LINE_ITEMS);
      if (saved) {
        let parsed: LineItemDefinition[] = JSON.parse(saved);

        // One-time migration: Move all Current Assets -> Inventories Semi-Expendable items
        // under "Inventory Held for Consumption" and add "Semi-Expendable Machinery and Equipment"
        if (localStorage.getItem(LOCAL_STORAGE_KEY_SEMI_EXP_MIGRATED) !== 'true') {
          parsed = parsed.map((item) => {
            const isSemiExpInventory =
              (item.statementType || 'position') === 'position' &&
              item.subsection === 'Current Assets' &&
              item.group === 'Inventories' &&
              (item.id.startsWith('semi_exp_') ||
                item.name.toLowerCase().startsWith('semi-expendable') ||
                item.subgroup === 'Semi-Expendable Machinery and Equipment' ||
                item.subgroup === 'Semi-Expendable Furniture, Fixtures & Books');
            return isSemiExpInventory
              ? { ...item, subgroup: 'Inventory Held for Consumption' }
              : item;
          });

          const newSemiExpItem = DEFAULT_LINE_ITEMS.find((i) => i.id === 'semi_exp_machinery_equip');
          if (newSemiExpItem && !parsed.some((i) => i.id === newSemiExpItem.id)) {
            const insertIdx = parsed.findIndex(
              (i) => i.id === 'semi_exp_office_equip' || i.subgroup === 'Inventory Held for Consumption' && i.id.startsWith('semi_exp_')
            );
            if (insertIdx >= 0) {
              parsed = [
                ...parsed.slice(0, insertIdx),
                newSemiExpItem,
                ...parsed.slice(insertIdx),
              ];
            } else {
              const afterSuppliesIdx = parsed.findIndex((i) => i.id === 'other_supplies_materials_inv');
              if (afterSuppliesIdx >= 0) {
                parsed = [
                  ...parsed.slice(0, afterSuppliesIdx + 1),
                  newSemiExpItem,
                  ...parsed.slice(afterSuppliesIdx + 1),
                ];
              } else {
                parsed = [...parsed, newSemiExpItem];
              }
            }
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_SEMI_EXP_MIGRATED, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (!parsed.some((i) => i.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ITEM.id)) {
          let lastPpeIdx = -1;
          parsed.forEach((item, idx) => {
            if (
              (item.statementType || 'position') === 'position' &&
              item.group === 'Property, Plant and Equipment'
            ) {
              lastPpeIdx = idx;
            }
          });
          if (lastPpeIdx >= 0) {
            parsed = [
              ...parsed.slice(0, lastPpeIdx + 1),
              AGGREGATED_ACCUMULATED_DEPRECIATION_ITEM,
              ...parsed.slice(lastPpeIdx + 1),
            ];
          } else {
            parsed = [...parsed, AGGREGATED_ACCUMULATED_DEPRECIATION_ITEM];
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_LINE_ITEMS_V2) !== 'true') {
          const nonPerfOrCustomPerf = parsed.filter(
            (i) => i.statementType !== 'performance' || i.isCustom === true
          );
          parsed = [...nonPerfOrCustomPerf, ...DEFAULT_PERFORMANCE_LINE_ITEMS];
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_LINE_ITEMS_V2, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_CASH_FLOWS_LINE_ITEMS_V2) !== 'true') {
          const nonCashFlowsOrCustom = parsed.filter(
            (i) => i.statementType !== 'cash_flows' || i.isCustom === true
          );
          parsed = [...nonCashFlowsOrCustom, ...DEFAULT_CASH_FLOWS_LINE_ITEMS];
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_CASH_FLOWS_LINE_ITEMS_V2, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_CASH_INV_REC_UACS_V6) !== 'true') {
          const currentAssetUacsDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.subsection === 'Current Assets' &&
              i.order < 280
          );
          const defaultById = new Map(currentAssetUacsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = currentAssetUacsDefaults.filter((i) => !existingItemIds.has(i.id));
          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_CASH_INV_REC_UACS_V6, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_INVENTORIES_UACS_V7) !== 'true') {
          const inventoryUacsDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.group === 'Inventories' &&
              i.order >= 260 &&
              i.order <= 350
          );
          const invDefaultById = new Map(inventoryUacsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = invDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingInvIds = new Set(parsed.map((i) => i.id));
          const missingInvItems = inventoryUacsDefaults.filter((i) => !existingInvIds.has(i.id));
          if (missingInvItems.length > 0) {
            const next = [...parsed];
            missingInvItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_INVENTORIES_UACS_V7, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_INVENTORIES_UACS_V8) !== 'true') {
          const inventorySemiExpDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.group === 'Inventories' &&
              i.order >= 352 &&
              i.order <= 482
          );
          const invDefaultById = new Map(inventorySemiExpDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = invDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingInvIds = new Set(parsed.map((i) => i.id));
          const missingInvItems = inventorySemiExpDefaults.filter((i) => !existingInvIds.has(i.id));
          if (missingInvItems.length > 0) {
            const next = [...parsed];
            missingInvItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_INVENTORIES_UACS_V8, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_INV_PPE_UACS_V9) !== 'true') {
          const invPpeUacsDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 490 &&
              i.order <= 710
          );
          const defaultById = new Map(invPpeUacsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = invPpeUacsDefaults.filter((i) => !existingItemIds.has(i.id));
          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_INV_PPE_UACS_V9, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PPE_INFRA_UACS_V10) !== 'true') {
          const ppeInfraUacsDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 720 &&
              i.order <= 820
          );
          const defaultById = new Map(ppeInfraUacsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = ppeInfraUacsDefaults.filter((i) => !existingItemIds.has(i.id));
          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PPE_INFRA_UACS_V10, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PPE_BLDG_MACH_UACS_V11) !== 'true') {
          const ppeBldgMachUacsDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 830 &&
              i.order <= 1012
          );
          const defaultById = new Map(ppeBldgMachUacsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = ppeBldgMachUacsDefaults.filter((i) => !existingItemIds.has(i.id));
          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PPE_BLDG_MACH_UACS_V11, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PPE_MACH_TRANS_UACS_V12) !== 'true') {
          const ppeMachTransUacsDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 1020 &&
              i.order <= 1198
          );
          const defaultById = new Map(ppeMachTransUacsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = ppeMachTransUacsDefaults.filter((i) => !existingItemIds.has(i.id));
          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PPE_MACH_TRANS_UACS_V12, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PPE_TRANS_FURN_LEASE_UACS_V13) !== 'true') {
          const ppeTransFurnLeaseDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 1199 &&
              i.order <= 1273.03
          );
          const defaultById = new Map(ppeTransFurnLeaseDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = ppeTransFurnLeaseDefaults.filter((i) => !existingItemIds.has(i.id));
          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PPE_TRANS_FURN_LEASE_UACS_V13, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PPE_LEASE_HERITAGE_SC_UACS_V14) !== 'true') {
          const ppeLeaseHeritageScDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 1273.04 &&
              i.order <= 1275.17
          );
          const defaultById = new Map(ppeLeaseHeritageScDefaults.map((i) => [i.id, i]));
          const movedHeritageIds = new Set([
            'heritage_historical_buildings',
            'acc_dep_historical_buildings',
            'heritage_other_assets',
            'acc_dep_other_heritage',
          ]);

          const migratedMovedItems: LineItemDefinition[] = [];
          parsed = parsed
            .map((item) => {
              const def = defaultById.get(item.id);
              if (!def) return item;
              const updated: LineItemDefinition = {
                ...item,
                name: def.name,
                group: def.group,
                subgroup: def.subgroup,
                order: def.order,
                uacs: item.uacs || def.uacs,
                isContra: def.isContra,
                parentItemId: def.parentItemId,
              };
              if (movedHeritageIds.has(item.id)) {
                migratedMovedItems.push(updated);
              }
              return updated;
            })
            .filter((item) => !movedHeritageIds.has(item.id));

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const itemsToInsert = [
            ...migratedMovedItems,
            ...ppeLeaseHeritageScDefaults.filter(
              (i) => !existingItemIds.has(i.id) && !movedHeritageIds.has(i.id)
            ),
          ].sort((a, b) => a.order - b.order);

          if (itemsToInsert.length > 0) {
            const next = [...parsed];
            itemsToInsert.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PPE_LEASE_HERITAGE_SC_UACS_V14, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PPE_SC_BEARER_CIP_UACS_V15) !== 'true') {
          const ppeScBearerCipDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 1275.18 &&
              i.order <= 1280
          );
          const defaultById = new Map(ppeScBearerCipDefaults.map((i) => [i.id, i]));
          const movedCipIds = new Set([
            'cip_infrastructure_assets',
            'cip_buildings_structures',
          ]);

          const migratedMovedCip: LineItemDefinition[] = [];
          parsed = parsed
            .map((item) => {
              const def = defaultById.get(item.id);
              if (!def) return item;
              const updated: LineItemDefinition = {
                ...item,
                name: def.name,
                group: def.group,
                subgroup: def.subgroup,
                order: def.order,
                uacs: item.uacs || def.uacs,
                isContra: def.isContra,
                parentItemId: def.parentItemId,
              };
              if (movedCipIds.has(item.id)) {
                migratedMovedCip.push(updated);
              }
              return updated;
            })
            .filter((item) => !movedCipIds.has(item.id));

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const itemsToInsert = [
            ...migratedMovedCip,
            ...ppeScBearerCipDefaults.filter(
              (i) => !existingItemIds.has(i.id) && !movedCipIds.has(i.id)
            ),
          ].sort((a, b) => a.order - b.order);

          if (itemsToInsert.length > 0) {
            const next = [...parsed];
            itemsToInsert.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PPE_SC_BEARER_CIP_UACS_V15, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_INTANGIBLE_ADV_PREP_UACS_V16) !== 'true') {
          const intangibleAdvPrepDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              ((i.order >= 550 && i.order <= 604) || (i.order >= 1412 && i.order <= 1439.04))
          );
          const defaultById = new Map(intangibleAdvPrepDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = intangibleAdvPrepDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_INTANGIBLE_ADV_PREP_UACS_V16, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_OTHER_ASSETS_LIAB_PAYABLES_V17) !== 'true') {
          const otherAssetsLiabPayablesDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              ((i.order >= 605 && i.order <= 640.5) || (i.order >= 1439.11 && i.order <= 1488))
          );
          const defaultById = new Map(otherAssetsLiabPayablesDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = otherAssetsLiabPayablesDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_OTHER_ASSETS_LIAB_PAYABLES_V17, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_LIAB_LOANS_IAP_INTRA_UACS_V18) !== 'true') {
          const liabLoansIapIntraDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 1488.1 &&
              i.order <= 1600
          );
          const defaultById = new Map(liabLoansIapIntraDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = liabLoansIapIntraDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_LIAB_LOANS_IAP_INTRA_UACS_V18, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_LIAB_TRUST_DEFERRED_EQUITY_UACS_V19) !== 'true') {
          const trustDeferredEquityDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              i.order >= 1610 &&
              i.order <= 1650
          );
          const defaultById = new Map(trustDeferredEquityDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = trustDeferredEquityDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_LIAB_TRUST_DEFERRED_EQUITY_UACS_V19, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_EQUITY_UNREALIZED_PERF_TAX_UACS_V20) !== 'true') {
          const posUnrealizedDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) => (i.statementType || 'position') === 'position' && i.order === 1660
          );
          const perfTaxDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1001 && i.order <= 1001.312
          );
          const perfDefaultById = new Map(perfTaxDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const next = [...parsed];

          posUnrealizedDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });

          perfTaxDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order)
            .forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });

          parsed = next;

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_EQUITY_UNREALIZED_PERF_TAX_UACS_V20, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_TAX_GOODS_OTHERS_UACS_V21) !== 'true') {
          const perfTaxGoodsOthersDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1001.313 && i.order <= 1001.405
          );
          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfTaxGoodsOthersDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_TAX_GOODS_OTHERS_UACS_V21, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_TAX_FP_SERVICE_UACS_V22) !== 'true') {
          const perfTaxFpServiceDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1001.410 && i.order <= 1006.32
          );
          const perfDefaultById = new Map(perfTaxFpServiceDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfTaxFpServiceDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_TAX_FP_SERVICE_UACS_V22, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_SERVICE_BUSINESS_UACS_V23) !== 'true') {
          const perfServiceBusinessDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1006.33 && i.order <= 1012.11
          );
          const perfDefaultById = new Map(perfServiceBusinessDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfServiceBusinessDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_SERVICE_BUSINESS_UACS_V23, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_BUSINESS_INCOME_UACS_V24) !== 'true') {
          const perfBusinessIncomeDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1012.12 && i.order <= 1014.99
          );
          const perfDefaultById = new Map(perfBusinessIncomeDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfBusinessIncomeDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_BUSINESS_INCOME_UACS_V24, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_ASSIST_SHARES_GAINS_UACS_V25) !== 'true') {
          const perfAssistSharesGainsDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) =>
              (i.order >= 1015.01 && i.order <= 1016.90) ||
              (i.order >= 1501 && i.order <= 1507)
          );
          const perfDefaultById = new Map(perfAssistSharesGainsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfAssistSharesGainsDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_ASSIST_SHARES_GAINS_UACS_V25, 'true');
          } catch {
            // ignore storage write error
          }
        }

        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_GAINS_NONOP_PS_UACS_V26) !== 'true') {
          const perfGainsNonOpPsDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) =>
              (i.order >= 1016.91 && i.order <= 1017) ||
              (i.order >= 1101 && i.order <= 1107) ||
              (i.order >= 1601.1 && i.order <= 1603)
          );
          const perfDefaultById = new Map(perfGainsNonOpPsDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfGainsNonOpPsDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_GAINS_NONOP_PS_UACS_V26, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // One-time migration: 'acc_imp_aquaculture' was used by two accounts. It stays with
        // Biological Assets > Accumulated Impairment Losses-Aquaculture; the PPE account
        // (Land Improvements, Aquaculture Structures, UACS 1060201200) becomes
        // 'acc_imp_aquaculture_structures'. The V9 migration also overwrote the Biological
        // Assets entry with the PPE definition, so that entry is restored here.
        if (localStorage.getItem(LOCAL_STORAGE_KEY_ACC_IMP_AQUACULTURE_ID_FIX_V27) !== 'true') {
          const OLD_ID = 'acc_imp_aquaculture';
          const NEW_ID = 'acc_imp_aquaculture_structures';
          const PPE_GROUP = 'Property, Plant and Equipment';
          const bioDef = DEFAULT_LINE_ITEMS.find(
            (i) => i.id === OLD_ID && i.group === 'Biological Assets'
          );
          const ppeDef = DEFAULT_LINE_ITEMS.find((i) => i.id === NEW_ID);

          const oldEntries = parsed.filter((i) => i.id === OLD_ID);
          const hasBioEntry = oldEntries.some((i) => i.group !== PPE_GROUP);
          // Saved amounts keyed by the old id belong to the Biological Assets account, except
          // when the saved list only ever held the PPE account under that id.
          const amountsBelongToPpe = oldEntries.length > 0 && !hasBioEntry;

          let keptBio = false;
          let hasPpeEntry = parsed.some((i) => i.id === NEW_ID);
          const next: LineItemDefinition[] = [];
          parsed.forEach((item) => {
            if (item.id !== OLD_ID) {
              next.push(item);
              return;
            }
            if (item.group === PPE_GROUP) {
              if (!hasPpeEntry) {
                next.push({ ...item, id: NEW_ID });
                hasPpeEntry = true;
              }
              return;
            }
            if (keptBio) return;
            keptBio = true;
            next.push(
              bioDef
                ? {
                    ...item,
                    name: bioDef.name,
                    group: bioDef.group,
                    subgroup: bioDef.subgroup,
                    order: bioDef.order,
                    isContra: bioDef.isContra,
                    parentItemId: bioDef.parentItemId,
                    uacs: item.uacs === ppeDef?.uacs ? bioDef.uacs : item.uacs,
                  }
                : item
            );
          });
          parsed = next;

          const insertByOrder = (item: LineItemDefinition) => {
            const insertAt = parsed.findIndex(
              (existing) =>
                (existing.statementType || 'position') === 'position' &&
                existing.order > item.order
            );
            if (insertAt >= 0) {
              parsed.splice(insertAt, 0, item);
            } else {
              parsed.push(item);
            }
          };
          if (ppeDef && !hasPpeEntry) insertByOrder(ppeDef);

          if (amountsBelongToPpe) {
            try {
              const savedData = localStorage.getItem(LOCAL_STORAGE_KEY_DATA);
              const store: FinancialDataStore | null = savedData ? JSON.parse(savedData) : null;
              if (store && typeof store === 'object') {
                Object.values(store).forEach((byDivision) => {
                  Object.values(byDivision || {}).forEach((amounts) => {
                    if (amounts && OLD_ID in amounts && !(NEW_ID in amounts)) {
                      amounts[NEW_ID] = amounts[OLD_ID];
                      delete amounts[OLD_ID];
                    }
                  });
                });
                localStorage.setItem(LOCAL_STORAGE_KEY_DATA, JSON.stringify(store));
              }
            } catch {
              // ignore storage read/write error
            }
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_ACC_IMP_AQUACULTURE_ID_FIX_V27, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // One-time migration: complete PPE > Other Property, Plant and Equipment and
        // Biological Assets (Bearer and Consumable) with their UACS codes. Runs after V27 so
        // 'acc_imp_aquaculture' is already the Biological Assets account.
        if (localStorage.getItem(LOCAL_STORAGE_KEY_OTHER_PPE_BIOLOGICAL_UACS_V28) !== 'true') {
          const otherPpeBioDefaults = DEFAULT_LINE_ITEMS.filter(
            (i) =>
              (i.statementType || 'position') === 'position' &&
              ((i.order >= 1280 && i.order <= 1312) || (i.order >= 1340 && i.order <= 1411))
          );
          const defaultById = new Map(otherPpeBioDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = defaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
              isContra: def.isContra,
              parentItemId: def.parentItemId,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = otherPpeBioDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  (existing.statementType || 'position') === 'position' &&
                  existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_OTHER_PPE_BIOLOGICAL_UACS_V28, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // Personnel Services -> Other Compensation: Clothing/Uniform, Subsistence, Laundry,
        // Quarters, Productivity Incentive and Overseas Allowances with their UACS sub-accounts.
        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_PS_OTHER_COMP_UACS_V27) !== 'true') {
          const perfPsOtherCompDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1107 && i.order < 1112
          );
          const perfDefaultById = new Map(perfPsOtherCompDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfPsOtherCompDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_PS_OTHER_COMP_UACS_V27, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // Personnel Services -> Other Compensation: Overseas Allowance (military), Honoraria,
        // Hazard Pay, Longevity Pay, Overtime and Night Pay, Year-End Bonus, Cash Gift,
        // Mid-Year Bonus and Other Bonuses and Allowances with their UACS sub-accounts.
        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_PS_OTHER_COMP_UACS_V28) !== 'true') {
          const perfPsOtherCompDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1111.5 && i.order < 1120
          );
          const perfDefaultById = new Map(perfPsOtherCompDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (!def) return item;
            return {
              ...item,
              name: def.name,
              group: def.group,
              subgroup: def.subgroup,
              order: def.order,
              uacs: item.uacs || def.uacs,
            };
          });

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = perfPsOtherCompDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_PS_OTHER_COMP_UACS_V28, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // Personnel Services (rest of Other Compensation, Personnel Benefit Contributions,
        // Other Personnel Benefits) and MOOE from Traveling Expenses through
        // Repairs and Maintenance-Buildings and Other Structures, with UACS sub-accounts.
        // Also renames three MOOE sub-groups to their official COA titles.
        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_PS_MOOE_UACS_V29) !== 'true') {
          const RENAMED_SUBGROUPS: Record<string, string> = {
            'Training and Scholarship': 'Training and Scholarship Expenses',
            'Communication Expenses': 'Communications Expenses',
            'Awards/Rewards Expenses': 'Awards/Rewards, Prizes and Indemnities',
          };
          const batchDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) => i.order >= 1119.03 && i.order < 1245
          );
          const perfDefaultById = new Map(batchDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (def) {
              return {
                ...item,
                name: def.name,
                group: def.group,
                subgroup: def.subgroup,
                order: def.order,
                uacs: item.uacs || def.uacs,
              };
            }
            // Keep user-added accounts in the renamed sub-groups
            if (
              item.statementType === 'performance' &&
              item.group === 'Maintenance and Other Operating Expenses' &&
              item.subgroup &&
              RENAMED_SUBGROUPS[item.subgroup]
            ) {
              return { ...item, subgroup: RENAMED_SUBGROUPS[item.subgroup] };
            }
            return item;
          });

          // Re-sort performance items so moved accounts (e.g. Chalk Allowance) sit in order
          const perfSorted = parsed
            .filter((i) => i.statementType === 'performance')
            .sort((a, b) => a.order - b.order);
          let perfIdx = 0;
          parsed = parsed.map((i) => (i.statementType === 'performance' ? perfSorted[perfIdx++] : i));

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = batchDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_PS_MOOE_UACS_V29, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // MOOE from Repairs and Maintenance-Machinery and Equipment through Other MOOE,
        // Assistance/Subsidy to (kept in the Transfers section), Financial Expenses,
        // Direct Costs and Depreciation through Leased Assets, with UACS sub-accounts.
        // Also renames the Taxes sub-group to its official COA title.
        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_MOOE_FIN_DEPR_UACS_V30) !== 'true') {
          const RENAMED_SUBGROUPS: Record<string, string> = {
            'Taxes, Insurance, Premiums and Other Fees': 'Taxes, Insurance Premiums and Other Fees',
          };
          const batchDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) =>
              (i.order >= 1244.99 && i.order < 1408) || (i.order >= 1508.1 && i.order <= 1511)
          );
          const perfDefaultById = new Map(batchDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (def) {
              return {
                ...item,
                name: def.name,
                group: def.group,
                subgroup: def.subgroup,
                order: def.order,
                uacs: item.uacs || def.uacs,
              };
            }
            // Keep user-added accounts in the renamed sub-groups
            if (
              item.statementType === 'performance' &&
              item.group === 'Maintenance and Other Operating Expenses' &&
              item.subgroup &&
              RENAMED_SUBGROUPS[item.subgroup]
            ) {
              return { ...item, subgroup: RENAMED_SUBGROUPS[item.subgroup] };
            }
            return item;
          });

          // Re-sort performance items so moved accounts (e.g. Chalk Allowance) sit in order
          const perfSorted = parsed
            .filter((i) => i.statementType === 'performance')
            .sort((a, b) => a.order - b.order);
          let perfIdx = 0;
          parsed = parsed.map((i) => (i.statementType === 'performance' ? perfSorted[perfIdx++] : i));

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = batchDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_MOOE_FIN_DEPR_UACS_V30, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // Non-Cash Expenses (all Depreciation, Amortization and Impairment Loss accounts,
        // renumbered 1401-1429 to keep UACS order) and the Losses section, with UACS sub-accounts.
        if (localStorage.getItem(LOCAL_STORAGE_KEY_PERF_NONCASH_LOSSES_UACS_V31) !== 'true') {
          const batchDefaults = DEFAULT_PERFORMANCE_LINE_ITEMS.filter(
            (i) =>
              (i.group === 'Non-Cash Expenses' && i.order >= 1401 && i.order < 1430) ||
              (i.section === 'LOSSES' && i.order >= 1604 && i.order < 1605)
          );
          const perfDefaultById = new Map(batchDefaults.map((i) => [i.id, i]));

          parsed = parsed.map((item) => {
            const def = perfDefaultById.get(item.id);
            if (def) {
              return {
                ...item,
                name: def.name,
                group: def.group,
                subgroup: def.subgroup,
                order: def.order,
                uacs: item.uacs || def.uacs,
              };
            }
            return item;
          });

          // Re-sort performance items so moved accounts (e.g. Chalk Allowance) sit in order
          const perfSorted = parsed
            .filter((i) => i.statementType === 'performance')
            .sort((a, b) => a.order - b.order);
          let perfIdx = 0;
          parsed = parsed.map((i) => (i.statementType === 'performance' ? perfSorted[perfIdx++] : i));

          const existingItemIds = new Set(parsed.map((i) => i.id));
          const missingItems = batchDefaults
            .filter((i) => !existingItemIds.has(i.id))
            .sort((a, b) => a.order - b.order);

          if (missingItems.length > 0) {
            const next = [...parsed];
            missingItems.forEach((item) => {
              const insertAt = next.findIndex(
                (existing) =>
                  existing.statementType === 'performance' && existing.order > item.order
              );
              if (insertAt >= 0) {
                next.splice(insertAt, 0, item);
              } else {
                next.push(item);
              }
            });
            parsed = next;
          }

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_PERF_NONCASH_LOSSES_UACS_V31, 'true');
          } catch {
            // ignore storage write error
          }
        }

        // Accumulated Depreciation-Reforestation Projects: UACS 1060202100 (kept if the user already set one)
        if (localStorage.getItem(LOCAL_STORAGE_KEY_REFORESTATION_UACS_V32) !== 'true') {
          parsed = parsed.map((item) =>
            item.id === 'acc_dep_reforestation' && !item.uacs ? { ...item, uacs: '1060202100' } : item
          );
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY_REFORESTATION_UACS_V32, 'true');
          } catch {
            // ignore storage write error
          }
        }

        const existingIds = new Set(parsed.map((i) => i.id));
        const missingPerf = DEFAULT_PERFORMANCE_LINE_ITEMS.filter((i) => !existingIds.has(i.id));
        const missingCashFlows = DEFAULT_CASH_FLOWS_LINE_ITEMS.filter((i) => !existingIds.has(i.id));
        const missingNetAssets = DEFAULT_NET_ASSETS_LINE_ITEMS.filter((i) => !existingIds.has(i.id));
        const missingBudgetComparison = DEFAULT_BUDGET_COMPARISON_LINE_ITEMS.filter(
          (i) => !existingIds.has(i.id)
        );

        if (missingCashFlows.length > 0) {
          const next = [...parsed];
          missingCashFlows.forEach((item) => {
            const insertAt = next.findIndex(
              (existing) => existing.statementType === 'cash_flows' && existing.order > item.order
            );
            if (insertAt >= 0) {
              next.splice(insertAt, 0, item);
            } else {
              next.push(item);
            }
          });
          parsed = next;
        }

        const missing = [...missingPerf, ...missingNetAssets, ...missingBudgetComparison];
        return missing.length > 0 ? [...parsed, ...missing] : parsed;
      }
    } catch {
      // fallback
    }
    return [
      ...DEFAULT_LINE_ITEMS,
      ...DEFAULT_PERFORMANCE_LINE_ITEMS,
      ...DEFAULT_CASH_FLOWS_LINE_ITEMS,
      ...DEFAULT_NET_ASSETS_LINE_ITEMS,
      ...DEFAULT_BUDGET_COMPARISON_LINE_ITEMS,
    ];
  });

  // Financial Data Store: starts empty by default; one-time purge removes legacy pre-seeded sample data
  const [dataStore, setDataStore] = useState<FinancialDataStore>(() => {
    try {
      if (localStorage.getItem(LOCAL_STORAGE_KEY_DEFAULT_DATA_CLEARED) !== 'true') {
        localStorage.removeItem(LOCAL_STORAGE_KEY_DATA);
        localStorage.removeItem(LOCAL_STORAGE_KEY_AGGREGATION_METADATA);
        localStorage.setItem(LOCAL_STORAGE_KEY_DEFAULT_DATA_CLEARED, 'true');
        return {};
      }
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_DATA);
      if (saved) {
        const parsed = JSON.parse(saved);
        return typeof parsed === 'object' && parsed !== null ? parsed : {};
      }
    } catch {
      // fallback
    }
    return BENCHMARK_FINANCIAL_DATA;
  });

  // Persisted Aggregation Metadata Store (for aggregated umbrella accounts per division & fiscal year)
  const [aggregationStore, setAggregationStore] = useState<AggregationMetadataStore>(() => {
    try {
      if (localStorage.getItem(LOCAL_STORAGE_KEY_DEFAULT_DATA_CLEARED) !== 'true') {
        return {};
      }
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_AGGREGATION_METADATA);
      if (saved) {
        const parsed = JSON.parse(saved);
        return typeof parsed === 'object' && parsed !== null ? parsed : {};
      }
    } catch {
      // fallback
    }
    return {};
  });

  // Transfer notification toast state
  const [transferToastMessage, setTransferToastMessage] = useState<string | null>(null);

  // Keyboard shortcuts (Region VI app): see ShortcutsCard for the list
  const [showShortcuts, setShowShortcuts] = useState(false);
  // Back and Forward over the pages opened (Region VI app), like a web browser
  const STATEMENT_PAGES: ActiveTab[] = ['entry', 'divisional', 'consolidated'];
  const place = useMemo(
    () => ({ tab: activeTab, statement: STATEMENT_PAGES.includes(activeTab) ? selectedStatement : null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTab, selectedStatement]
  );
  const samePlace = useCallback(
    (a: typeof place, b: typeof place) => a.tab === b.tab && a.statement === b.statement,
    []
  );
  const goToPlace = useCallback((p: typeof place) => {
    setActiveTab(p.tab);
    if (p.statement) setSelectedStatement(p.statement);
  }, []);
  const pageHistory = usePageHistory(place, samePlace, goToPlace);
  const pageHistoryRef = useRef(pageHistory);
  pageHistoryRef.current = pageHistory;
  useEffect(() => {
    if (IS_FUNDS_APP) return;
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (document.querySelector('[role=dialog][aria-modal=true], [data-other-tab-notice]')) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft') pageHistoryRef.current.goBack();
      else pageHistoryRef.current.goForward();
    };
    // The side buttons on a mouse
    const onMouse = (e: MouseEvent) => {
      if (e.button !== 3 && e.button !== 4) return;
      if (document.querySelector('[role=dialog][aria-modal=true], [data-other-tab-notice]')) return;
      e.preventDefault();
      if (e.button === 3) pageHistoryRef.current.goBack();
      else pageHistoryRef.current.goForward();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mouseup', onMouse);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mouseup', onMouse);
    };
  }, []);

  const shortcutState = useRef({ activeTab, divisions, selectedDivisionId });
  shortcutState.current = { activeTab, divisions, selectedDivisionId };
  // Region VI: remember the last few office / year / statement picks for "Recently opened"
  useEffect(() => {
    if ((activeTab !== 'entry' && activeTab !== 'divisional')) return;
    rememberRecent({ officeId: selectedDivisionId, year: selectedYear, statement: selectedStatement });
  }, [activeTab, selectedDivisionId, selectedYear, selectedStatement]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      // Leave shortcuts alone while a window is open (it has its own keys)
      if (document.querySelector('[role=dialog][aria-modal=true]')) return;
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
      const { activeTab: tab, divisions: offices, selectedDivisionId: officeId } = shortcutState.current;
      if (e.key === '?' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowShortcuts(true);
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        window.print();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-5]$/.test(e.code)) {
        e.preventDefault();
        setSelectedStatement(STATEMENT_CARDS[Number(e.code.slice(5)) - 1].id);
        if (tab !== 'divisional' && tab !== 'consolidated' && tab !== 'entry') setActiveTab('divisional');
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && offices.length) {
        e.preventDefault();
        const i = offices.findIndex((d) => d.id === officeId);
        const next = (i + (e.key === 'ArrowDown' ? 1 : -1) + offices.length) % offices.length;
        setSelectedDivisionId(offices[next].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // "Print all statements" (detailed and condensed versions): lay them out off-screen, open the print window, then tidy up
  const [printAll, setPrintAll] = useState<{ mode: 'divisional' | 'consolidated'; condensed: boolean } | null>(null);
  useEffect(() => {
    if (!printAll) return;
    const t = window.setTimeout(() => {
      document.documentElement.classList.add('printing-all');
      window.print();
      document.documentElement.classList.remove('printing-all');
      setPrintAll(null);
    }, 400);
    return () => window.clearTimeout(t);
  }, [printAll]);

  // Change history: whenever saved amounts change, log what changed and what did it
  const changeSourceRef = useRef('');
  const prevDataStoreRef = useRef(dataStore);
  // Undo for big changes: the data as it was just before, offered for a few seconds after
  const undoSnapshotRef = useRef<{
    label: string;
    data: FinancialDataStore;
    agg: AggregationMetadataStore;
    at: number;
  } | null>(null);
  const [undoOffer, setUndoOffer] = useState<{
    id: number;
    text: string;
    data: FinancialDataStore;
    agg: AggregationMetadataStore;
    label: string;
  } | null>(null);
  const rememberForUndo = (label: string) => {
    // One action can call several handlers at once (save, then remove): keep the first.
    const existing = undoSnapshotRef.current;
    if (existing && Date.now() - existing.at < 1500) return;
    undoSnapshotRef.current = { label, data: dataStore, agg: aggregationStore, at: Date.now() };
  };
  useEffect(() => {
    const prev = prevDataStoreRef.current;
    prevDataStoreRef.current = dataStore;
    if (prev === dataStore) return;
    const changes = diffStores(prev, dataStore);
    recordHistory(changeSourceRef.current || 'Changed an amount', changes);
    changeSourceRef.current = '';
    const pendingSnap = undoSnapshotRef.current;
    undoSnapshotRef.current = null;
    // A snapshot left from an action that changed nothing is stale.
    const snap = pendingSnap && Date.now() - pendingSnap.at < 1500 ? pendingSnap : null;
    // Any other change makes an earlier Undo out of date.
    if (!snap && changes.length > 0) setUndoOffer(null);
    if (snap && changes.length > 0) {
      setUndoOffer({
        id: Date.now(),
        text: `${snap.label}: ${changes.length.toLocaleString()} amount${changes.length === 1 ? '' : 's'} changed.`,
        data: snap.data,
        agg: snap.agg,
        label: snap.label,
      });
    }
  }, [dataStore]);
  const closeUndo = useCallback(() => setUndoOffer(null), []);
  const handleUndo = () => {
    if (!undoOffer) return;
    changeSourceRef.current = `Undid: ${undoOffer.label}`;
    setDataStore(undoOffer.data);
    setAggregationStore(undoOffer.agg);
    setUndoOffer(null);
    setTransferToastMessage(`Undone: ${undoOffer.label}. The amounts are back as they were.`);
  };

  // Locked (finished) years can't be changed; returns true and shows a notice when blocked
  const blockIfLocked = (...years: string[]) => {
    const locked = readLockedYears();
    const hit = years.find((y) => locked.has(String(y)));
    if (!hit) return false;
    setTransferToastMessage(`FY ${hit} is locked, so nothing was changed. Unlock it in Settings → Finished years.`);
    return true;
  };

  // In-memory unsaved batches & drafts per (year, division, statement) — intentionally NOT persisted to storage
  // so they survive switching statements/tabs in-session but clear when the window/webpage is closed.
  const [budgetDraftsByKey, setBudgetDraftsByKey] = useState<Record<string, BudgetComparisonDraft>>({});

  const hasPendingUnsavedEntries = useMemo(() => {
    return Object.values(budgetDraftsByKey).some((d) => d.isDirty);
  }, [budgetDraftsByKey]);

  useEffect(() => {
    if (!hasPendingUnsavedEntries) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasPendingUnsavedEntries]);

  const handleBudgetDraftChange = useCallback((draftKey: string, draft: BudgetComparisonDraft | null) => {
    setBudgetDraftsByKey((prev) => {
      if (!draft || !draft.isDirty) {
        if (!(draftKey in prev)) return prev;
        const copy = { ...prev };
        delete copy[draftKey];
        return copy;
      }
      return {
        ...prev,
        [draftKey]: draft,
      };
    });
  }, []);

  // Hierarchy Meta Store (UACS codes for section/grandfather/father/subgroup nodes)
  const [hierarchyMeta, setHierarchyMeta] = useState<HierarchyMetaStore>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY_HIERARCHY_META);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const merged: HierarchyMetaStore = { ...DEFAULT_HIERARCHY_META, ...parsed };
          if (localStorage.getItem(LOCAL_STORAGE_KEY_CASH_UACS_META_V2) !== 'true') {
            const curAssetsKey = getSubsectionMetaKey('position', 'Current Assets');
            if (merged[curAssetsKey]?.uacs === '1000000000') {
              delete merged[curAssetsKey];
            }
            merged[getSectionMetaKey('position', 'ASSETS')] = merged[
              getSectionMetaKey('position', 'ASSETS')
            ] || { uacs: '1000000000' };
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY_CASH_UACS_META_V2, 'true');
            } catch {
              // ignore storage write error
            }
          }
          return merged;
        }
      }
    } catch {
      // fallback
    }
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_CASH_UACS_META_V2, 'true');
    } catch {
      // ignore storage write error
    }
    return { ...DEFAULT_HIERARCHY_META };
  });

  // Global Confirmation Modals for Cross-Component Prompting
  const [isResetBenchmarkModalOpen, setIsResetBenchmarkModalOpen] = useState(false);
  const [pendingAddLineItem, setPendingAddLineItem] = useState<{ name: string; group: string } | null>(null);
  const [pendingDeleteLineItem, setPendingDeleteLineItem] = useState<LineItemDefinition | null>(null);

  // Persistence Sync
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_DIVISIONS, JSON.stringify(divisions));
    } catch (e) {
      console.error(e);
    }
  }, [divisions]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_LINE_ITEMS, JSON.stringify(lineItems));
    } catch (e) {
      console.error(e);
    }
  }, [lineItems]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_HIERARCHY_META, JSON.stringify(hierarchyMeta));
    } catch (e) {
      console.error(e);
    }
  }, [hierarchyMeta]);

  // The first run only stores what was just loaded; after that each run is a real save.
  const dataSavedOnceRef = useRef(false);
  useEffect(() => {
    const json = JSON.stringify(dataStore);
    const save = () => {
      localStorage.setItem(LOCAL_STORAGE_KEY_DATA, json);
      if (dataSavedOnceRef.current) markSaved();
      dataSavedOnceRef.current = true;
    };
    try {
      save();
    } catch (e) {
      console.error(e);
      // Region VI app: storage full? Make room by dropping the older half of the change history, then try again.
      try {
        if (IS_FUNDS_APP || !trimHistoryForSpace()) throw e;
        save();
      } catch {
        markSaveFailed();
      }
    }
  }, [dataStore]);
  // The newest amounts, for the backup offered when saving failed
  const latestDataRef = useRef(dataStore);
  latestDataRef.current = dataStore;

  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_STORAGE_KEY_AGGREGATION_METADATA,
        JSON.stringify(aggregationStore)
      );
    } catch (e) {
      console.error(e);
    }
  }, [aggregationStore]);

  useEffect(() => {
    if (divisions.length > 0 && !divisions.some((d) => d.id === selectedDivisionId)) {
      setSelectedDivisionId(divisions[0].id);
      return;
    }
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_SELECTED_DIVISION, selectedDivisionId);
    } catch (e) {
      console.error(e);
    }
  }, [selectedDivisionId, divisions]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_SELECTED_YEAR, selectedYear);
      sessionStorage.setItem(SESSION_STORAGE_KEY_YEAR, selectedYear);
    } catch (e) {
      console.error(e);
    }
  }, [selectedYear]);

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY_STATEMENT, selectedStatement);
    } catch {
      // ignore storage write error
    }
  }, [selectedStatement]);

  // Handlers for Data Entry
  const handleSaveAmount = (year: string, divisionId: string, lineItemId: string, amount: number) => {
    if (blockIfLocked(year)) return;
    changeSourceRef.current = 'Typed an amount';
    setDataStore((prev) => {
      const yearCopy = { ...(prev[year] || {}) };
      const divCopy = { ...(yearCopy[divisionId] || {}) };
      divCopy[lineItemId] = amount;
      yearCopy[divisionId] = divCopy;
      return {
        ...prev,
        [year]: yearCopy,
      };
    });
  };

  const handleSaveBatchAmounts = (
    year: string,
    divisionId: string,
    entries: { lineItemId: string; amount: number }[],
    aggregationRecords?: DivisionAggregationRecord[]
  ) => {
    if (blockIfLocked(year)) return;
    changeSourceRef.current = 'Saved from Encode & Upload';
    rememberForUndo(
      `Saved for ${divisions.find((d) => d.id === divisionId)?.name || `the ${W.unit}`}, FY ${year}`
    );
    const batchTotals = new Map<string, number>();
    entries.forEach(({ lineItemId, amount }) => {
      batchTotals.set(
        lineItemId,
        Math.round(((batchTotals.get(lineItemId) ?? 0) + amount) * 10000) / 10000
      );
    });

    setDataStore((prev) => {
      const yearCopy = { ...(prev[year] || {}) };
      const divCopy = { ...(yearCopy[divisionId] || {}) };
      batchTotals.forEach((totalAmount, lineItemId) => {
        divCopy[lineItemId] = totalAmount;
      });
      yearCopy[divisionId] = divCopy;
      return {
        ...prev,
        [year]: yearCopy,
      };
    });

    setAggregationStore((prev) => {
      const yearCopy = { ...(prev[year] || {}) };
      const divCopy = { ...(yearCopy[divisionId] || {}) };
      let changed = false;

      const recordsById = new Map<string, DivisionAggregationRecord>();
      (aggregationRecords || []).forEach((rec) => {
        recordsById.set(rec.lineItemId, rec);
      });

      recordsById.forEach((rec, id) => {
        divCopy[id] = rec;
        changed = true;
      });

      batchTotals.forEach((totalAmount, lineItemId) => {
        if (recordsById.has(lineItemId)) return;
        const existingRec = divCopy[lineItemId];
        if (existingRec && (Math.abs(totalAmount) < 0.005 || Math.abs(existingRec.totalAmount - totalAmount) >= 0.01)) {
          delete divCopy[lineItemId];
          changed = true;
        }
      });

      if (!changed) return prev;
      yearCopy[divisionId] = divCopy;
      return {
        ...prev,
        [year]: yearCopy,
      };
    });
  };

  const handleDeleteAmount = (year: string, divisionId: string, lineItemId: string) => {
    if (blockIfLocked(year)) return;
    changeSourceRef.current = 'Removed an amount';
    rememberForUndo('Removed an amount');
    setDataStore((prev) => {
      if (!prev[year] || !prev[year][divisionId]) return prev;
      const yearCopy = { ...prev[year] };
      const divCopy = { ...yearCopy[divisionId] };
      delete divCopy[lineItemId];
      yearCopy[divisionId] = divCopy;
      return {
        ...prev,
        [year]: yearCopy,
      };
    });

    setAggregationStore((prev) => {
      if (!prev[year]?.[divisionId]?.[lineItemId]) return prev;
      const yearCopy = { ...prev[year] };
      const divCopy = { ...yearCopy[divisionId] };
      delete divCopy[lineItemId];
      yearCopy[divisionId] = divCopy;
      return {
        ...prev,
        [year]: yearCopy,
      };
    });
  };

  const handleDeleteAllDivisionAmounts = (year: string, divisionId: string) => {
    if (blockIfLocked(year)) return;
    changeSourceRef.current = `Cleared a ${W.unit}'s year`;
    rememberForUndo(`Cleared ${divisions.find((d) => d.id === divisionId)?.name || `the ${W.unit}`}, FY ${year}`);
    setDataStore((prev) => {
      if (!prev[year] || !prev[year][divisionId]) return prev;
      const yearCopy = { ...prev[year] };
      delete yearCopy[divisionId];
      return {
        ...prev,
        [year]: yearCopy,
      };
    });

    setAggregationStore((prev) => {
      if (!prev[year]?.[divisionId]) return prev;
      const yearCopy = { ...prev[year] };
      delete yearCopy[divisionId];
      return {
        ...prev,
        [year]: yearCopy,
      };
    });
  };

  // Handlers for Divisions
  const handleAddDivision = (name: string) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newDiv: Division = {
      id: `${id}-${Date.now().toString().slice(-4)}`,
      name,
      isDefault: false,
    };
    setDivisions((prev) => [...prev, newDiv]);
    setSelectedDivisionId(newDiv.id);
  };

  const handleDeleteDivision = (id: string) => {
    setDivisions((prev) => prev.filter((d) => d.id !== id));
    if (selectedDivisionId === id) {
      const remaining = divisions.filter((d) => d.id !== id);
      if (remaining.length > 0) {
        setSelectedDivisionId(remaining[0].id);
      }
    }
  };

  const handleResetDivisionsToDefault = () => {
    setDivisions(INITIAL_DIVISIONS);
    setSelectedDivisionId(INITIAL_DIVISIONS[0].id);
  };

  // Handlers for Line Items
  /** Adds an account; with afterId it goes right after that account. Returns the new id. */
  const handleAddLineItem = (itemData: Omit<LineItemDefinition, 'id' | 'order'>, afterId?: string) => {
    const id = itemData.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const anchor = afterId ? lineItems.find((i) => i.id === afterId) : undefined;
    const newItem: LineItemDefinition = {
      ...itemData,
      id: `${id}_${Date.now().toString().slice(-4)}`,
      order: anchor ? anchor.order + 0.01 : lineItems.length * 10 + 10,
    };
    setLineItems((prev) => {
      const at = afterId ? prev.findIndex((i) => i.id === afterId) : -1;
      if (at < 0) return [...prev, newItem];
      return [...prev.slice(0, at + 1), newItem, ...prev.slice(at + 1)];
    });
    return newItem.id;
  };

  const handleUpdateLineItem = (
    id: string,
    updates: Omit<LineItemDefinition, 'id' | 'order'>
  ) => {
    setLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const handleDeleteLineItem = (id: string) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleResetLineItemsToDefault = () => {
    setLineItems([
      ...DEFAULT_LINE_ITEMS,
      ...DEFAULT_PERFORMANCE_LINE_ITEMS,
      ...DEFAULT_CASH_FLOWS_LINE_ITEMS,
      ...DEFAULT_NET_ASSETS_LINE_ITEMS,
      ...DEFAULT_BUDGET_COMPARISON_LINE_ITEMS,
    ]);
    setHierarchyMeta({ ...DEFAULT_HIERARCHY_META });
  };

  const handleUpdateHierarchyNode = useCallback((update: HierarchyNodeUpdate) => {
    const stmt = update.statementType || 'position';
    const trimmedName = update.newName.trim();
    if (!trimmedName) return;
    const trimmedUacs = update.uacs?.trim() || undefined;

    if (update.level === 'section' && update.oldSection) {
      const secKey = getSectionMetaKey(stmt, update.oldSection);
      setHierarchyMeta((prev) => {
        const next = { ...prev };
        if (trimmedUacs) {
          next[secKey] = { uacs: trimmedUacs };
        } else {
          delete next[secKey];
        }
        return next;
      });
    } else if (update.level === 'subsection') {
      const oldSub = update.oldSubsection;
      if (trimmedName !== oldSub) {
        setLineItems((prev) =>
          prev.map((item) =>
            (item.statementType || 'position') === stmt && item.subsection === oldSub
              ? { ...item, subsection: trimmedName }
              : item
          )
        );
      }

      setHierarchyMeta((prev) => {
        const next: HierarchyMetaStore = {};
        const oldSubPrefix = `grp::${stmt}::${oldSub}::`;
        const oldSgrpPrefix = `sgrp::${stmt}::${oldSub}::`;
        Object.entries(prev).forEach(([k, val]) => {
          if (k === getSubsectionMetaKey(stmt, oldSub)) return;
          if (trimmedName !== oldSub && k.startsWith(oldSubPrefix)) {
            const rest = k.slice(oldSubPrefix.length);
            next[`grp::${stmt}::${trimmedName}::${rest}`] = val;
          } else if (trimmedName !== oldSub && k.startsWith(oldSgrpPrefix)) {
            const rest = k.slice(oldSgrpPrefix.length);
            next[`sgrp::${stmt}::${trimmedName}::${rest}`] = val;
          } else {
            next[k] = val;
          }
        });
        const newKey = getSubsectionMetaKey(stmt, trimmedName);
        if (trimmedUacs) {
          next[newKey] = { uacs: trimmedUacs };
        }
        return next;
      });
    } else if (update.level === 'group' && update.oldGroup) {
      const oldSub = update.oldSubsection;
      const oldGrp = update.oldGroup;
      if (trimmedName !== oldGrp) {
        setLineItems((prev) =>
          prev.map((item) =>
            (item.statementType || 'position') === stmt &&
            item.subsection === oldSub &&
            item.group === oldGrp
              ? { ...item, group: trimmedName }
              : item
          )
        );
      }

      setHierarchyMeta((prev) => {
        const next: HierarchyMetaStore = {};
        const oldSgrpPrefix = `sgrp::${stmt}::${oldSub}::${oldGrp}::`;
        Object.entries(prev).forEach(([k, val]) => {
          if (k === getGroupMetaKey(stmt, oldSub, oldGrp)) return;
          if (trimmedName !== oldGrp && k.startsWith(oldSgrpPrefix)) {
            const rest = k.slice(oldSgrpPrefix.length);
            next[`sgrp::${stmt}::${oldSub}::${trimmedName}::${rest}`] = val;
          } else {
            next[k] = val;
          }
        });
        const newKey = getGroupMetaKey(stmt, oldSub, trimmedName);
        if (trimmedUacs) {
          next[newKey] = { uacs: trimmedUacs };
        }
        return next;
      });
    } else if (update.level === 'subgroup' && update.oldGroup && update.oldSubgroup) {
      const oldSub = update.oldSubsection;
      const oldGrp = update.oldGroup;
      const oldSgrp = update.oldSubgroup;
      if (trimmedName !== oldSgrp) {
        setLineItems((prev) =>
          prev.map((item) =>
            (item.statementType || 'position') === stmt &&
            item.subsection === oldSub &&
            item.group === oldGrp &&
            item.subgroup === oldSgrp
              ? { ...item, subgroup: trimmedName }
              : item
          )
        );
      }

      setHierarchyMeta((prev) => {
        const next = { ...prev };
        delete next[getSubgroupMetaKey(stmt, oldSub, oldGrp, oldSgrp)];
        const newKey = getSubgroupMetaKey(stmt, oldSub, oldGrp, trimmedName);
        if (trimmedUacs) {
          next[newKey] = { uacs: trimmedUacs };
        } else {
          delete next[newKey];
        }
        return next;
      });
    }
  }, []);

  // Transfer division data handler
  const handleTransferDivisionData = (
    fromYear: string,
    fromDivId: string,
    toYear: string,
    toDivId: string,
    mode: 'move' | 'copy'
  ) => {
    if (blockIfLocked(toYear, ...(mode === 'move' ? [fromYear] : []))) return;
    changeSourceRef.current = mode === 'move' ? `Moved data between ${W.units}/years` : `Copied data between ${W.units}/years`;
    rememberForUndo(mode === 'move' ? 'Moved data' : 'Copied data');
    setDataStore((prev) => {
      const fromEntries = (prev[fromYear] && prev[fromYear][fromDivId]) || {};
      const toYearCopy = { ...(prev[toYear] || {}) };
      const toDivCopy = { ...(toYearCopy[toDivId] || {}) };

      toYearCopy[toDivId] = {
        ...toDivCopy,
        ...fromEntries,
      };

      let nextStore: FinancialDataStore = {
        ...prev,
        [toYear]: toYearCopy,
      };

      if (mode === 'move') {
        const fromYearCopy = { ...(nextStore[fromYear] || {}) };
        delete fromYearCopy[fromDivId];
        nextStore = {
          ...nextStore,
          [fromYear]: fromYearCopy,
        };
      }

      return nextStore;
    });

    setAggregationStore((prev) => {
      const fromEntries = prev[fromYear]?.[fromDivId];
      if (!fromEntries && mode !== 'move') return prev;
      const toYearCopy = { ...(prev[toYear] || {}) };
      const toDivCopy = { ...(toYearCopy[toDivId] || {}) };
      if (fromEntries) {
        toYearCopy[toDivId] = {
          ...toDivCopy,
          ...fromEntries,
        };
      }
      let nextStore: AggregationMetadataStore = {
        ...prev,
        [toYear]: toYearCopy,
      };
      if (mode === 'move' && prev[fromYear]?.[fromDivId]) {
        const fromYearCopy = { ...(nextStore[fromYear] || {}) };
        delete fromYearCopy[fromDivId];
        nextStore = {
          ...nextStore,
          [fromYear]: fromYearCopy,
        };
      }
      return nextStore;
    });

    setSelectedDivisionId(toDivId);
    setSelectedYear(toYear);

    const fromName = divisions.find((d) => d.id === fromDivId)?.name || fromDivId;
    const toName = divisions.find((d) => d.id === toDivId)?.name || toDivId;
    setTransferToastMessage(
      `Transferred financial details from ${fromName} (${fromYear}) to ${toName} (${toYear}) [${mode === 'move' ? 'Moved' : 'Copied'}].`
    );
  };

  // Clear all stored financial data
  const handleResetBenchmark = () => {
    // Locked (finished) years are kept
    const locked = readLockedYears();
    changeSourceRef.current = 'Deleted all data';
    rememberForUndo('Deleted all data');
    setDataStore((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([year]) => locked.has(year)))
    );
    if (locked.size > 0) {
      setTransferToastMessage(`All data was deleted except the locked years (FY ${Array.from(locked).sort().join(', FY ')}).`);
    }
    setAggregationStore((prev) => Object.fromEntries(Object.entries(prev).filter(([year]) => locked.has(year))));
    setIsResetBenchmarkModalOpen(false);
  };

  // Live accounting report calculation for the side checks panel
  const activeDivForChecks = activeTab === 'consolidated' ? undefined : selectedDivisionId;
  const currentEntityName = activeTab === 'consolidated'
    ? IS_FUNDS_APP ? 'Regional Office VI (All Funds)' : 'Consolidated Region VI (All Funds)'
    : divisions.find((d) => d.id === selectedDivisionId)?.name || 'Regional Office VI';

  const auditReport = useMemo(() => {
    return buildCrossStatementAuditReport(
      lineItems,
      dataStore,
      selectedYear,
      activeDivForChecks
    );
  }, [lineItems, dataStore, selectedYear, activeDivForChecks]);

  const isBalanced = auditReport.allPassed;

  return (
    <div className="min-h-screen bg-th-canvas text-th-text flex antialiased transition-colors overflow-x-clip">
      {/* Persistent Left Rail Navigation (Desktop) & Slide-Over Drawer (Mobile/Tablet) */}
      <SidebarNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onShowShortcuts={() => setShowShortcuts(true)}
        pageHistory={IS_FUNDS_APP ? undefined : pageHistory}
      />
      {showShortcuts && <ShortcutsCard onClose={() => setShowShortcuts(false)} />}
      <AmountReadout />

      {/* Right Column: Top Context Bar + Main Workspace + Audit Drawer + Footer */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopContextBar
          activeTab={activeTab}
          divisions={divisions}
          selectedDivisionId={selectedDivisionId}
          onSelectDivision={setSelectedDivisionId}
          selectedYear={selectedYear}
          onSelectYear={setSelectedYear}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenOptions={() => setActiveTab('options')}
          isAuditOpen={isAuditOpen}
          onToggleAudit={() => setIsAuditOpen((prev) => !prev)}
          isBalanced={isBalanced}
          failedChecksCount={auditReport.failedChecksCount}
          totalChecksCount={auditReport.checks.length}
        />

        {printAll &&
          createPortal(
            <div className="print-all-sheet" aria-hidden="true">
              <Suspense fallback={null}>
                {(
                  [
                    ['position', false],
                    ['position', true],
                    ['performance', false],
                    ['performance', true],
                    ['cash_flows', false],
                    ['cash_flows', true],
                    ['net_assets', false],
                    ['budget_comparison', false],
                  ] as [FinancialStatementType, boolean][]
                ).map(
                  ([stmt, condensed]) => (
                    <div key={`${stmt}-${condensed}`} className="print-all-page">
                      {printAll.mode === 'divisional' ? (
                        <DivisionalFSView
                          divisions={divisions}
                          lineItems={lineItems}
                          selectedDivisionId={selectedDivisionId}
                          selectedYear={selectedYear}
                          dataStore={dataStore}
                          aggregationStore={aggregationStore}
                          selectedStatement={stmt}
                          initialCondensed={condensed}
                        />
                      ) : (
                        <ConsolidatedFSView
                          divisions={divisions}
                          lineItems={lineItems}
                          selectedYear={selectedYear}
                          dataStore={dataStore}
                          selectedStatement={stmt}
                          initialCondensed={condensed}
                        />
                      )}
                    </div>
                  )
                )}
              </Suspense>
            </div>,
            document.body
          )}

        <WelcomeTour />
        <DownloadNotice />
        <BackupReminder />
        {!IS_FUNDS_APP && <OtherTabNotice />}
        {!IS_FUNDS_APP && <SaveFailedWindow latest={() => ({ [LOCAL_STORAGE_KEY_DATA]: JSON.stringify(latestDataRef.current) })} />}
        <UndoBar offer={undoOffer} onUndo={handleUndo} onClose={closeUndo} />

        {/* Transfer Notification Banner */}
        <UpdateNotice />
        {transferToastMessage && (
          <div className="bg-th-subtle border-b border-th-border-strong px-4 sm:px-6 lg:px-8 py-3 transition-colors no-print">
            <div className="max-w-[1680px] mx-auto flex items-center justify-between gap-3 text-sm font-bold text-th-text">
              <div className="flex items-center gap-2.5 flex-wrap">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{transferToastMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setTransferToastMessage(null)}
                className="text-th-muted hover:text-th-text p-1 rounded-md cursor-pointer"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Container */}
        <div
          className="flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 print:max-w-none print:p-0 print:m-0 max-w-[1680px]"
        >
          <div className="flex gap-6 items-start print:block">
            <main className="flex-1 min-w-0 w-full space-y-5 print:space-y-0">
              {/* Page title: tells the user where they are and what this page is for */}
              {activeTab !== 'options' && activeTab !== 'about' && (
              <div key={`title-${activeTab}`} className="anim-page">
                <RidgeHero
                  kicker={
                    activeTab === 'entry' || activeTab === 'divisional' || activeTab === 'changes'
                      ? `${currentEntityName} · FY ${selectedYear}`
                      : activeTab === 'install'
                      ? W.appName
                      : activeTab === 'notes'
                      ? `${W.groupName} · All years`
                      : `${W.groupName} · FY ${selectedYear}`
                  }
                  title={isCheckTab(activeTab) ? CHECK_INFO.label : PAGE_INFO[activeTab].label}
                  description={isCheckTab(activeTab) ? tw('See who is done, compare offices and spot big changes from last year') : PAGE_INFO[activeTab].description}
                />
              </div>
              )}
              {isCheckTab(activeTab) && <CheckCompareTabs activeTab={activeTab} onChange={setActiveTab} />}
              {(activeTab === 'entry' ||
                activeTab === 'divisional' ||
                activeTab === 'consolidated') && (
                <StatementSwitcherBar
                  selectedStatement={selectedStatement}
                  onSelectStatement={setSelectedStatement}
                />
              )}
            <div key={`page-${activeTab}`} className="anim-page">
            <Suspense fallback={<ViewLoadingFallback />}>
            {activeTab === 'entry' && (
              <DataEntryForm
                divisions={divisions}
                lineItems={lineItems}
                selectedDivisionId={selectedDivisionId}
                onSelectDivision={setSelectedDivisionId}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                dataStore={dataStore}
                aggregationStore={aggregationStore}
                onSaveBatchAmounts={handleSaveBatchAmounts}
                onDeleteAmount={handleDeleteAmount}
                onDeleteAllDivisionAmounts={handleDeleteAllDivisionAmounts}
                onNavigateToViewFS={() => setActiveTab('divisional')}
                onAddLineItemPrompt={(name, group) => setPendingAddLineItem({ name, group })}
                onAddLineItem={handleAddLineItem}
                onDeleteLineItemPrompt={(item) => setPendingDeleteLineItem(item)}
                selectedStatement={selectedStatement}
                onSelectStatement={setSelectedStatement}
                budgetDraftsByKey={budgetDraftsByKey}
                onBudgetDraftChange={handleBudgetDraftChange}
                onOpenDataBank={() => handleNavigateToOptions('databank')}
              />
            )}

            {activeTab === 'divisional' && (
              <DivisionalFSView
                divisions={divisions}
                lineItems={lineItems}
                selectedDivisionId={selectedDivisionId}
                onSelectDivision={setSelectedDivisionId}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                dataStore={dataStore}
                aggregationStore={aggregationStore}
                onSaveAmount={handleSaveAmount}
                onSaveBatchAmounts={(y, d, entries) => handleSaveBatchAmounts(y, d, entries)}
                onAddLineItem={handleAddLineItem}
                selectedStatement={selectedStatement}
                onSelectStatement={setSelectedStatement}
                onPrintAll={(condensed) => setPrintAll({ mode: 'divisional', condensed })}
                onGoToEntry={() => setActiveTab('entry')}
                onOpenHistory={() => handleNavigateToOptions('history')}
              />
            )}

            {activeTab === 'consolidated' && (
              <ConsolidatedFSView
                divisions={divisions}
                lineItems={lineItems}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                dataStore={dataStore}
                selectedStatement={selectedStatement}
                onSelectStatement={setSelectedStatement}
                onPrintAll={(condensed) => setPrintAll({ mode: 'consolidated', condensed })}
                onGoToEntry={() => setActiveTab('entry')}
                onOpenOfficeReport={(officeId) => {
                  setSelectedDivisionId(officeId);
                  setActiveTab('divisional');
                }}
              />
            )}

            {activeTab === 'matrix' && (
              <ConsolidatedMatrixView
                divisions={divisions}
                lineItems={lineItems}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                dataStore={dataStore}
              />
            )}

            {activeTab === 'status' && (
              <StatusBoardView
                divisions={divisions}
                lineItems={lineItems}
                dataStore={dataStore}
                selectedYear={selectedYear}
                onOpen={(officeId, statement) => {
                  setSelectedDivisionId(officeId);
                  setSelectedStatement(statement);
                  setActiveTab('divisional');
                }}
              />
            )}

            {activeTab === 'changes' && (
              <YearChangesView
                divisions={divisions}
                lineItems={lineItems}
                dataStore={dataStore}
                selectedDivisionId={selectedDivisionId}
                selectedYear={selectedYear}
                onOpen={(statement) => {
                  setSelectedStatement(statement);
                  setActiveTab('divisional');
                }}
              />
            )}

            {activeTab === 'notes' && (
              <NotesView
                divisions={divisions}
                lineItems={lineItems}
                onOpen={(scope, year, statement) => {
                  setSelectedYear(year);
                  setSelectedStatement(statement);
                  if (scope === CONSOLIDATED_SCOPE) {
                    setActiveTab('consolidated');
                  } else {
                    setSelectedDivisionId(scope);
                    setActiveTab('divisional');
                  }
                }}
              />
            )}

            {activeTab === 'options' && (
              <OptionsView
                initialSubTab={optionsSubTab}
                divisions={divisions}
                onAddDivision={handleAddDivision}
                onDeleteDivision={handleDeleteDivision}
                onResetDivisions={handleResetDivisionsToDefault}
                lineItems={lineItems}
                onAddLineItem={handleAddLineItem}
                onUpdateLineItem={handleUpdateLineItem}
                onDeleteLineItem={handleDeleteLineItem}
                onResetLineItems={handleResetLineItemsToDefault}
                hierarchyMeta={hierarchyMeta}
                onUpdateHierarchyNode={handleUpdateHierarchyNode}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                dataStore={dataStore}
                onSaveAmount={handleSaveAmount}
                onResetBenchmark={handleResetBenchmark}
                onClearOfficeYear={handleDeleteAllDivisionAmounts}
                onTransferDivisionData={handleTransferDivisionData}
                selectedStatement={selectedStatement}
                onSelectStatement={setSelectedStatement}
                onOpenReport={(officeId, year, statement) => {
                  setSelectedDivisionId(officeId);
                  setSelectedYear(year);
                  setSelectedStatement(statement);
                  setActiveTab('divisional');
                }}
              />
            )}

            {activeTab === 'install' && <HowToInstallView />}

            {activeTab === 'about' && (
              <AboutView
                currentOfficeName={currentEntityName}
                selectedYear={selectedYear}
                selectedStatement={selectedStatement}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}
            </Suspense>
            </div>
          </main>

          {/* Dedicated Accounting Checks & Audit Console */}
          <AccountingAuditDrawer
            isOpen={isAuditOpen}
            onToggle={() => setIsAuditOpen((prev) => !prev)}
            isPinned={isAuditPinned}
            onTogglePin={() => setIsAuditPinned((prev) => !prev)}
            selectedYear={selectedYear}
            divisionName={currentEntityName}
            auditReport={auditReport}
          />
          </div>
        </div>

        {/* Footer (No-Print) */}
        <footer className={`bg-th-surface border-t border-th-border ${IS_FUNDS_APP ? 'py-5 text-sm' : 'app-footer py-3 text-xs'} text-th-muted no-print mt-auto transition-colors`}>
          <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="font-medium">
              Commission on Audit (COA) · Region VI Western Visayas · {IS_FUNDS_APP ? 'Regional Office (RO) Consolidation App' : 'Regional Consolidation App'}
            </div>
            <div className="flex items-center gap-3 font-medium">
              {IS_FUNDS_APP && (
                <>
                  <span>All Funds</span>
                  <span>·</span>
                </>
              )}
              <span>COA GAM Framework</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Global Confirmation Prompt for Clearing All Data */}
      <ConfirmModal
        isOpen={isResetBenchmarkModalOpen}
        title="Clear All Financial Data?"
        message={`Are you sure you want to remove all saved financial balances across all ${W.units} and fiscal years? Every ${W.unit} will start at zero.`}
        confirmLabel="Yes, Clear All Data"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleResetBenchmark}
        onCancel={() => setIsResetBenchmarkModalOpen(false)}
      />

      {/* Prompt for Adding Line Item */}
      <ConfirmModal
        isOpen={pendingAddLineItem !== null}
        title="Add Line Item Confirmation"
        message={`Are you sure you want to add the line item "${pendingAddLineItem?.name}" under "${pendingAddLineItem?.group}"?`}
        confirmLabel="Yes, Add Line Item"
        cancelLabel="Cancel"
        variant="primary"
        onConfirm={() => {
          if (pendingAddLineItem) {
            handleAddLineItem({
              name: pendingAddLineItem.name,
              section: 'ASSETS',
              subsection: 'Current Assets',
              group: pendingAddLineItem.group,
              isCustom: true,
            });
            setPendingAddLineItem(null);
          }
        }}
        onCancel={() => setPendingAddLineItem(null)}
      />

      {/* Prompt for Deleting Line Item Choice */}
      <ConfirmModal
        isOpen={pendingDeleteLineItem !== null}
        title="Remove Line Item Confirmation"
        message={`Are you sure you want to remove "${pendingDeleteLineItem?.name}" from the line items choices?`}
        confirmLabel="Yes, Remove Line Item"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteLineItem) {
            handleDeleteLineItem(pendingDeleteLineItem.id);
            setPendingDeleteLineItem(null);
          }
        }}
        onCancel={() => setPendingDeleteLineItem(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
