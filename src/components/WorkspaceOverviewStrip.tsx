import React, { useMemo } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { Division, FinancialDataStore, LineItemDefinition } from '../types/fs';
import { ActiveTab } from './Navbar';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { TipsButton } from './TipsButton';
import { calculateReport } from '../utils/calculations';
import { calculateCashFlowsSummary } from '../utils/cashFlowCalculations';
import { calculateNetAssetsSummary } from '../utils/netAssetsCalculations';
import { calculateBudgetComparisonSummary } from '../utils/budgetComparisonCalculations';
import { formatAccounting } from '../utils/formatters';

interface WorkspaceOverviewStripProps {
  activeTab: ActiveTab;
  selectedStatement: FinancialStatementType;
  divisions: Division[];
  selectedDivisionId: string;
  selectedYear: string;
  lineItems: LineItemDefinition[];
  dataStore: FinancialDataStore;
}

const GUIDE_CONTENT: Record<
  ActiveTab,
  { title: string; steps: string[] }
> = {
  entry: {
    title: 'How to Encode or Upload Figures',
    steps: [
      'Confirm your Office and Year at the top-left of the screen.',
      'Pick a Financial Report from the 5 report tabs right below.',
      'Type an account & peso amount (or upload an Excel file), then press "Save All Entries".',
    ],
  },
  divisional: {
    title: 'Viewing One Office’s Official Report',
    steps: [
      'Switch Office or Year at the top-left to inspect any division.',
      'Toggle between "Detailed Report" and "Condensed Summary" above the sheet.',
      'Click "Print Official Copy" to print on A4 paper or save as PDF.',
    ],
  },
  consolidated: {
    title: 'Region VI Consolidated Report',
    steps: [
      'Automatically combines all Region VI offices for the selected Year.',
      'Use the search box to find any account across the sheet.',
      'Divisions with temporary combined depreciation are automatically flagged.',
    ],
  },
  matrix: {
    title: 'Comparing All Offices Side by Side',
    steps: [
      'Scroll sideways to inspect every Schools Division Office column by column.',
      'Filter by section or search by account name.',
      'Click "Export Matrix CSV" to open the table in Excel.',
    ],
  },
  options: {
    title: 'Data, Offices & Display Settings',
    steps: [
      'Use "Data Bank" to look up and edit any saved balance across offices.',
      'Manage Schools Division Offices or add/edit Accounts in the catalog.',
      'Adjust Light/Dark Mode, Text Size, and Color Theme anytime.',
    ],
  },
  about: {
    title: 'About & User Guide',
    steps: [
      'Read the project background, step-by-step instructions, and non-redundant workflow tips.',
      'Log review feedback or audit notes locally and copy or download them anytime.',
    ],
  },
  install: {
    title: 'How to Install',
    steps: ['Follow the picture steps to put the app on a Windows computer.'],
  },
};

export const WorkspaceOverviewStrip: React.FC<WorkspaceOverviewStripProps> = ({
  activeTab,
  selectedStatement,
  divisions,
  selectedDivisionId,
  selectedYear,
  lineItems,
  dataStore,
}) => {
  const isRegional = activeTab === 'consolidated' || activeTab === 'matrix';
  const targetDivId = isRegional ? undefined : selectedDivisionId;
  const activeOfficeName = isRegional
    ? 'All Region VI Offices (Consolidated)'
    : divisions.find((d) => d.id === selectedDivisionId)?.name || 'Selected Office';

  const metrics = useMemo(() => {
    if (activeTab === 'options' || activeTab === 'about') return [];

    if (activeTab === 'matrix' || selectedStatement === 'position') {
      const rep = calculateReport(lineItems, dataStore, selectedYear, targetDivId);
      const diff = Math.abs(rep.totalAssets - (rep.totalLiabilities + rep.totalEquity));
      const balanced = diff < 0.01;
      return [
        { label: 'Total Assets', value: `₱ ${formatAccounting(rep.totalAssets)}` },
        { label: 'Total Liabilities', value: `₱ ${formatAccounting(rep.totalLiabilities)}` },
        { label: 'Net Assets / Equity', value: `₱ ${formatAccounting(rep.totalEquity)}` },
        {
          label: 'Balance Status',
          value: balanced ? 'Balanced' : `Diff ₱ ${formatAccounting(diff)}`,
          status: balanced ? ('ok' as const) : ('warn' as const),
        },
      ];
    }

    if (selectedStatement === 'performance') {
      const perfItems = lineItems.filter((i) => (i.statementType || 'position') === 'performance');
      const divData = (id: string) => {
        if (targetDivId) return dataStore[selectedYear]?.[targetDivId]?.[id] || 0;
        return divisions.reduce((s, d) => s + (dataStore[selectedYear]?.[d.id]?.[id] || 0), 0);
      };
      const sumSection = (sec: string, respectContra = true) =>
        perfItems
          .filter((i) => i.section === sec)
          .reduce((s, it) => {
            const v = divData(it.id);
            return s + (respectContra && it.isContra ? -v : v);
          }, 0);
      const revenue = sumSection('REVENUE');
      const expenses = sumSection('EXPENSES');
      const trFrom = perfItems
        .filter((i) => i.section === 'TRANSFERS' && !i.group.startsWith('Less:'))
        .reduce((s, it) => s + divData(it.id), 0);
      const trTo = perfItems
        .filter((i) => i.section === 'TRANSFERS' && i.group.startsWith('Less:'))
        .reduce((s, it) => s + divData(it.id), 0);
      const nonOp = sumSection('NON_OPERATING');
      const losses = perfItems
        .filter((i) => i.section === 'LOSSES')
        .reduce((s, it) => s + Math.abs(divData(it.id)), 0);
      const surplus = revenue - expenses + (trFrom - trTo) + nonOp - losses;
      return [
        { label: 'Total Revenue', value: `₱ ${formatAccounting(revenue)}` },
        { label: 'Operating Expenses', value: `₱ ${formatAccounting(expenses)}` },
        { label: 'Net Transfers & Other', value: `₱ ${formatAccounting(trFrom - trTo + nonOp - losses)}` },
        { label: 'Surplus / (Deficit)', value: `₱ ${formatAccounting(surplus)}` },
      ];
    }

    if (selectedStatement === 'cash_flows') {
      const cf = calculateCashFlowsSummary(lineItems, dataStore, selectedYear, targetDivId);
      return [
        { label: 'Operating Cash Flow', value: `₱ ${formatAccounting(cf.netOperating)}` },
        { label: 'Cash on Jan 1', value: `₱ ${formatAccounting(cf.january1Cash)}` },
        { label: 'Net Change in Cash', value: `₱ ${formatAccounting(cf.netIncreaseDecrease)}` },
        { label: 'Ending Cash (Dec 31)', value: `₱ ${formatAccounting(cf.december31Cash)}` },
      ];
    }

    if (selectedStatement === 'net_assets') {
      const na = calculateNetAssetsSummary(dataStore, selectedYear, targetDivId);
      return [
        { label: 'Balance on Jan 1', value: `₱ ${formatAccounting(na.january1Balance)}` },
        { label: 'Restated Balance', value: `₱ ${formatAccounting(na.restatedBalance)}` },
        { label: 'Year Changes', value: `₱ ${formatAccounting(na.totalCalendarYearChanges)}` },
        { label: 'Ending Balance (Dec 31)', value: `₱ ${formatAccounting(na.december31Balance)}` },
      ];
    }

    const bc = calculateBudgetComparisonSummary(dataStore, selectedYear, targetDivId);
    return [
      { label: 'Original Budget (Payments)', value: `₱ ${formatAccounting(bc.totalPayments.original)}` },
      { label: 'Final Budget (Payments)', value: `₱ ${formatAccounting(bc.totalPayments.final)}` },
      { label: 'Actual Payments', value: `₱ ${formatAccounting(bc.totalPayments.actual)}` },
      { label: 'Net Receipts / Payment', value: `₱ ${formatAccounting(bc.netReceiptsPayments.actual)}` },
    ];
  }, [activeTab, selectedStatement, lineItems, dataStore, selectedYear, targetDivId, divisions]);

  const guide = GUIDE_CONTENT[activeTab];
  if (metrics.length === 0) return null;

  return (
    <section
      aria-label="Key figures summary"
      className="@container civic-card px-5 py-3.5 no-print transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-th-border text-sm">
        <div className="font-bold text-th-text flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <span className="truncate max-w-full">{activeOfficeName}</span>
          <span className="text-th-muted shrink-0" aria-hidden="true">·</span>
          <span className="font-semibold text-th-muted shrink-0">FY {selectedYear}</span>
        </div>
        {guide && (
          <TipsButton heading={guide.title}>
            <ol className="list-decimal pl-4 space-y-1.5">
              {guide.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </TipsButton>
        )}
      </div>

      <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4 gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="px-3.5 py-2.5 rounded-xl bg-th-subtle/50 border border-th-border/70 min-w-0"
          >
            <div className="text-xs font-semibold text-th-muted truncate">{m.label}</div>
            <div className="mt-0.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-th-text flex items-center gap-2 min-w-0">
              {m.status === 'ok' && (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              )}
              {m.status === 'warn' && (
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="truncate">{m.value}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
