import { LineItemDefinition } from '../types/fs';
import { CalculatedReport } from './calculations';

export const CONDENSED_NOTES_STORAGE_KEY = 'deped_ro6_condensed_notes_v1';

export const DEFAULT_CONDENSED_NOTES: Record<string, string> = {
  // Condensed Statement of Financial Position
  'Cash and Cash Equivalents': '6',
  'Receivables': '7',
  'Inventories': '8',
  'Other Current Assets': '9',
  'Property, Plant and Equipment': '10',
  'Biological Assets': '11',
  'Intangible Assets': '12',
  'Other Non-Current Assets': '13',
  'Financial Liabilities': '14',
  'Inter-Agency Payables': '15',
  'Intra-Agency Payables': '16',
  'Trust Liabilities': '17',
  'Other Payables': '19',

  // Condensed Statement of Financial Performance
  'Service and Business Income': '20',
  'Shares, Grants and Donation': '21',
  'Miscellaneous Income': '22',
  'Personnel Services': '23',
  'Maintenance and Other Operating Expenses': '24',
  'Financial Expenses': '25',
  'Non-Cash Expenses': '26',
  'Net Financial Assistance/Subsidy': '27',
};

export function loadCondensedNotes(): Record<string, string> {
  try {
    const saved = localStorage.getItem(CONDENSED_NOTES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_CONDENSED_NOTES, ...parsed };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_CONDENSED_NOTES };
}

export interface CondensedPerformanceRowSpec {
  key: string;
  label: string;
  noteKey: string;
  items: LineItemDefinition[];
  isOptionalExtra?: boolean;
}

export interface CondensedPerformanceStructure {
  revItems: LineItemDefinition[];
  expItems: LineItemDefinition[];
  trItems: LineItemDefinition[];
  trFromItems: LineItemDefinition[];
  trToItems: LineItemDefinition[];
  nonOpItems: LineItemDefinition[];
  lossItems: LineItemDefinition[];
  revenueRows: CondensedPerformanceRowSpec[];
  expenseRows: CondensedPerformanceRowSpec[];
  extraRevenueRows: CondensedPerformanceRowSpec[];
  extraExpenseRows: CondensedPerformanceRowSpec[];
  sumItemsNet: (items: LineItemDefinition[], report: CalculatedReport | undefined) => number;
  sumLossAbs: (report: CalculatedReport | undefined) => number;
  getTotalRevenue: (report: CalculatedReport | undefined) => number;
  getTotalExpenses: (report: CalculatedReport | undefined) => number;
  getOperatingSurplus: (report: CalculatedReport | undefined) => number;
  getNetSubsidy: (report: CalculatedReport | undefined) => number;
  getOtherOperatingIncome: (report: CalculatedReport | undefined) => number;
  getNetSurplus: (report: CalculatedReport | undefined) => number;
}

export function buildCondensedPerformanceStructure(
  perfItems: LineItemDefinition[]
): CondensedPerformanceStructure {
  const revItems = perfItems.filter((i) => i.section === 'REVENUE');
  const expItems = perfItems.filter((i) => i.section === 'EXPENSES');
  const trItems = perfItems.filter((i) => i.section === 'TRANSFERS');
  const trFromItems = trItems.filter((i) => !i.group.startsWith('Less:'));
  const trToItems = trItems.filter((i) => i.group.startsWith('Less:'));
  const nonOpItems = perfItems.filter((i) => i.section === 'NON_OPERATING');
  const lossItems = perfItems.filter((i) => i.section === 'LOSSES');

  const groupMatches = (group: string, targets: string[]) =>
    targets.some((t) => group.trim().toLowerCase() === t.toLowerCase());

  const revenueRows: CondensedPerformanceRowSpec[] = [
    {
      key: 'Service and Business Income',
      label: 'Service and Business Income',
      noteKey: 'Service and Business Income',
      items: revItems.filter((i) =>
        groupMatches(i.group, ['Service and Business Income'])
      ),
    },
    {
      key: 'Shares, Grants and Donation',
      label: 'Shares, Grants and Donation',
      noteKey: 'Shares, Grants and Donation',
      items: revItems.filter((i) =>
        groupMatches(i.group, ['Shares, Grants and Donations', 'Shares, Grants and Donation'])
      ),
    },
    {
      key: 'Miscellaneous Income',
      label: 'Miscellaneous Income',
      noteKey: 'Miscellaneous Income',
      items: revItems.filter((i) =>
        groupMatches(i.group, ['Miscellaneous Income'])
      ),
    },
  ];

  const assignedRevIds = new Set(revenueRows.flatMap((r) => r.items.map((i) => i.id)));
  const extraRevMap = new Map<string, LineItemDefinition[]>();
  revItems.forEach((item) => {
    if (assignedRevIds.has(item.id)) return;
    const list = extraRevMap.get(item.group) || [];
    list.push(item);
    extraRevMap.set(item.group, list);
  });
  const extraRevenueRows: CondensedPerformanceRowSpec[] = Array.from(
    extraRevMap.entries()
  ).map(([groupName, items]) => ({
    key: `extra-rev-${groupName}`,
    label: groupName,
    noteKey: groupName,
    items,
    isOptionalExtra: true,
  }));

  const expenseRows: CondensedPerformanceRowSpec[] = [
    {
      key: 'Personnel Services',
      label: 'Personnel Services',
      noteKey: 'Personnel Services',
      items: expItems.filter((i) => groupMatches(i.group, ['Personnel Services'])),
    },
    {
      key: 'Maintenance and Other Operating Expenses',
      label: 'Maintenance and Other Operating Expenses',
      noteKey: 'Maintenance and Other Operating Expenses',
      items: expItems.filter((i) =>
        groupMatches(i.group, ['Maintenance and Other Operating Expenses'])
      ),
    },
    {
      key: 'Financial Expenses',
      label: 'Financial Expenses',
      noteKey: 'Financial Expenses',
      items: expItems.filter((i) => groupMatches(i.group, ['Financial Expenses'])),
    },
    {
      key: 'Non-Cash Expenses',
      label: 'Non-Cash Expenses',
      noteKey: 'Non-Cash Expenses',
      items: expItems.filter((i) => groupMatches(i.group, ['Non-Cash Expenses'])),
    },
  ];

  const assignedExpIds = new Set(expenseRows.flatMap((r) => r.items.map((i) => i.id)));
  const extraExpMap = new Map<string, LineItemDefinition[]>();
  expItems.forEach((item) => {
    if (assignedExpIds.has(item.id)) return;
    const list = extraExpMap.get(item.group) || [];
    list.push(item);
    extraExpMap.set(item.group, list);
  });
  const extraExpenseRows: CondensedPerformanceRowSpec[] = Array.from(
    extraExpMap.entries()
  ).map(([groupName, items]) => ({
    key: `extra-exp-${groupName}`,
    label: groupName,
    noteKey: groupName,
    items,
    isOptionalExtra: true,
  }));

  const sumItemsNet = (
    items: LineItemDefinition[],
    report: CalculatedReport | undefined
  ) =>
    items.reduce((sum, item) => {
      const val = report?.values[item.id] || 0;
      return sum + (item.isContra ? -Math.abs(val) : val);
    }, 0);

  const sumLossAbs = (report: CalculatedReport | undefined) =>
    lossItems.reduce(
      (sum, item) => sum + Math.abs(report?.values[item.id] || 0),
      0
    );

  const getTotalRevenue = (report: CalculatedReport | undefined) =>
    sumItemsNet(revItems, report);

  const getTotalExpenses = (report: CalculatedReport | undefined) =>
    sumItemsNet(expItems, report);

  const getOperatingSurplus = (report: CalculatedReport | undefined) =>
    getTotalRevenue(report) - getTotalExpenses(report);

  const getNetSubsidy = (report: CalculatedReport | undefined) =>
    sumItemsNet(trFromItems, report) - sumItemsNet(trToItems, report);

  const getOtherOperatingIncome = (report: CalculatedReport | undefined) =>
    sumItemsNet(nonOpItems, report) - sumLossAbs(report);

  const getNetSurplus = (report: CalculatedReport | undefined) =>
    getOperatingSurplus(report) +
    getNetSubsidy(report) +
    getOtherOperatingIncome(report);

  return {
    revItems,
    expItems,
    trItems,
    trFromItems,
    trToItems,
    nonOpItems,
    lossItems,
    revenueRows,
    expenseRows,
    extraRevenueRows,
    extraExpenseRows,
    sumItemsNet,
    sumLossAbs,
    getTotalRevenue,
    getTotalExpenses,
    getOperatingSurplus,
    getNetSubsidy,
    getOtherOperatingIncome,
    getNetSurplus,
  };
}
