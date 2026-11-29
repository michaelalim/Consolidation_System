import { LineItemDefinition } from '../types/fs';
import { CalculatedReport } from './calculations';

export interface CondensedCashFlowRowSpec {
  key: string;
  label: string;
  items: LineItemDefinition[];
  isOptionalExtra?: boolean;
}

export interface CondensedCashFlowsStructure {
  operatingInflowRows: CondensedCashFlowRowSpec[];
  extraOperatingInflowRows: CondensedCashFlowRowSpec[];
  operatingOutflowRows: CondensedCashFlowRowSpec[];
  extraOperatingOutflowRows: CondensedCashFlowRowSpec[];
  investingInflowRows: CondensedCashFlowRowSpec[];
  extraInvestingInflowRows: CondensedCashFlowRowSpec[];
  investingOutflowRows: CondensedCashFlowRowSpec[];
  extraInvestingOutflowRows: CondensedCashFlowRowSpec[];
  financingInflowRows: CondensedCashFlowRowSpec[];
  financingOutflowRows: CondensedCashFlowRowSpec[];
  sumItemsNet: (items: LineItemDefinition[], report: CalculatedReport | undefined) => number;
}

const EXCLUDED_SUMMARY_IDS = new Set([
  'cf-sum-beg-cash',
  'cf-sum-end-cash',
  'cf-sum-net-inc-dec',
  'cf-sum-fx-effects',
]);

const groupMatches = (group: string, targets: string[]) =>
  targets.some((t) => group.trim().toLowerCase() === t.toLowerCase());

function buildSpecRows(
  sectionItems: LineItemDefinition[],
  prefix: string,
  specs: Array<{ label: string; matchGroups: string[] }>
): {
  coreRows: CondensedCashFlowRowSpec[];
  extraRows: CondensedCashFlowRowSpec[];
} {
  const coreRows: CondensedCashFlowRowSpec[] = specs.map((spec) => ({
    key: `${prefix}-${spec.label}`,
    label: spec.label,
    items: sectionItems.filter((item) => groupMatches(item.group, spec.matchGroups)),
  }));

  const assignedIds = new Set(coreRows.flatMap((r) => r.items.map((i) => i.id)));
  const extraMap = new Map<string, LineItemDefinition[]>();

  sectionItems.forEach((item) => {
    if (assignedIds.has(item.id)) return;
    const list = extraMap.get(item.group) || [];
    list.push(item);
    extraMap.set(item.group, list);
  });

  const extraRows: CondensedCashFlowRowSpec[] = Array.from(extraMap.entries()).map(
    ([groupName, items]) => ({
      key: `${prefix}-extra-${groupName}`,
      label: groupName,
      items,
      isOptionalExtra: true,
    })
  );

  return { coreRows, extraRows };
}

export function buildCondensedCashFlowsStructure(
  cfItems: LineItemDefinition[]
): CondensedCashFlowsStructure {
  const validItems = cfItems.filter(
    (item) =>
      (item.statementType || 'position') === 'cash_flows' &&
      !EXCLUDED_SUMMARY_IDS.has(item.id)
  );

  const opInflowItems = validItems.filter(
    (i) => i.section === 'CASH_OPERATING' && i.subgroup !== 'Cash Outflows'
  );
  const opOutflowItems = validItems.filter(
    (i) => i.section === 'CASH_OPERATING' && i.subgroup === 'Cash Outflows'
  );
  const invInflowItems = validItems.filter(
    (i) => i.section === 'CASH_INVESTING' && i.subgroup !== 'Cash Outflows'
  );
  const invOutflowItems = validItems.filter(
    (i) => i.section === 'CASH_INVESTING' && i.subgroup === 'Cash Outflows'
  );
  const finInflowItems = validItems.filter(
    (i) => i.section === 'CASH_FINANCING' && i.subgroup !== 'Cash Outflows'
  );
  const finOutflowItems = validItems.filter(
    (i) => i.section === 'CASH_FINANCING' && i.subgroup === 'Cash Outflows'
  );

  const operatingIn = buildSpecRows(opInflowItems, 'cf-op-in', [
    {
      label: 'Receipt of Notice of Cash Allocation',
      matchGroups: ['Receipt of Notice of Cash Allocation'],
    },
    {
      label: 'Collection of Income/Revenues',
      matchGroups: ['Collection of Income/Revenues'],
    },
    {
      label: 'Receipt of Assistance and Subsidy from Other NGAs, LGUs and GOCCs',
      matchGroups: ['Receipt of Assistance and Subsidy from Other NGAs, LGUs and GOCCs'],
    },
    {
      label: 'Collection of Receivables',
      matchGroups: ['Collection of Receivables'],
    },
    {
      label: 'Receipt of Inter-Agency Fund Transfers',
      matchGroups: ['Receipt of Inter-Agency Fund Transfers'],
    },
    {
      label: 'Receipt of Intra-Agency Fund Transfers',
      matchGroups: ['Receipt of Intra-Agency Fund Transfers'],
    },
    {
      label: 'Trust Receipts',
      matchGroups: ['Trust Receipts'],
    },
    {
      label: 'Other Receipts',
      matchGroups: ['Other Receipts'],
    },
    {
      label: 'Adjustments',
      matchGroups: ['Adjustments'],
    },
  ]);

  const operatingOut = buildSpecRows(opOutflowItems, 'cf-op-out', [
    {
      label: 'Replenishment of Negotiated MDS Checks (for BTr)',
      matchGroups: ['Replenishment of Negotiated MDS Checks (for BTr)'],
    },
    {
      label: 'Remittance to National Treasury',
      matchGroups: ['Remittance to National Treasury'],
    },
    {
      label: 'Payment of Expenses',
      matchGroups: ['Payment of Expenses'],
    },
    {
      label: 'Purchase of Inventories',
      matchGroups: ['Purchase of Inventories'],
    },
    {
      label: 'Purchase of Semi-Expendable Machinery, Equipment, Furniture, Fixtures and Books',
      matchGroups: [
        'Purchase of Semi-Expendable Machinery, Equipment, Furniture, Fixtures and Books',
      ],
    },
    {
      label: 'Grant of Cash Advances',
      matchGroups: ['Grant of Cash Advances'],
    },
    {
      label: 'Prepayments',
      matchGroups: ['Prepayments'],
    },
    {
      label: 'Refund of Deposits',
      matchGroups: ['Refund of Deposits'],
    },
    {
      label: 'Payment of Accounts Payable',
      matchGroups: ['Payment of Accounts Payable', 'Payment of Accounts Payables'],
    },
    {
      label: 'Payment of tax refunds payable',
      matchGroups: ['Payment of tax refunds payable'],
    },
    {
      label: 'Remittance of Personnel Benefit Contributions and Mandatory Deductions',
      matchGroups: ['Remittance of Personnel Benefit Contributions and Mandatory Deductions'],
    },
    {
      label: 'Grant of Financial Assistance/Subsidy',
      matchGroups: ['Grant of Financial Assistance/Subsidy'],
    },
    {
      label: 'Release of Inter-Agency Fund Transfers',
      matchGroups: ['Release of Inter-Agency Fund Transfers'],
    },
    {
      label: 'Release of Intra-Agency Fund Transfers',
      matchGroups: ['Release of Intra-Agency Fund Transfers'],
    },
    {
      label: 'Other Disbursements',
      matchGroups: ['Other Disbursements'],
    },
    {
      label: 'Reversal of Unutilized NCA',
      matchGroups: ['Reversal of Unutilized NCA'],
    },
    {
      label: 'Adjustments',
      matchGroups: ['Adjustments'],
    },
  ]);

  const investingIn = buildSpecRows(invInflowItems, 'cf-inv-in', [
    {
      label: 'Proceeds from Sale of Investment Property',
      matchGroups: ['Proceeds from Sale of Investment Property'],
    },
    {
      label: 'Sale of Investments',
      matchGroups: ['Sale of Investments'],
    },
    {
      label: 'Receipt of Cash Dividends',
      matchGroups: ['Receipt of Cash Dividends'],
    },
    {
      label: 'Proceeds from Matured/Return of Investments',
      matchGroups: ['Proceeds from Matured/Return of Investments'],
    },
    {
      label: 'Collection of Long-Term Loans',
      matchGroups: ['Collection of Long-Term Loans'],
    },
    {
      label: 'Proceeds from Sale of Other Assets',
      matchGroups: ['Proceeds from Sale of Other Assets'],
    },
  ]);

  const investingOut = buildSpecRows(invOutflowItems, 'cf-inv-out', [
    {
      label: 'Purchase/Construction of Property, Plant and Equipment',
      matchGroups: ['Purchase/Construction of Property, Plant and Equipment'],
    },
    {
      label: 'Purchase of Bearer Biological Assets',
      matchGroups: ['Purchase of Bearer Biological Assets'],
    },
    {
      label: 'Grant of Loans',
      matchGroups: ['Grant of Loans'],
    },
  ]);

  const buildFinancingRows = (
    items: LineItemDefinition[],
    prefix: string,
    genericGroup: string
  ): CondensedCashFlowRowSpec[] => {
    const map = new Map<string, LineItemDefinition[]>();
    items.forEach((item) => {
      const keyLabel =
        item.group && item.group !== genericGroup ? item.group : item.name;
      const list = map.get(keyLabel) || [];
      list.push(item);
      map.set(keyLabel, list);
    });
    return Array.from(map.entries()).map(([label, groupedItems]) => ({
      key: `${prefix}-${label}`,
      label,
      items: groupedItems,
      isOptionalExtra: true,
    }));
  };

  const financingInflowRows = buildFinancingRows(
    finInflowItems,
    'cf-fin-in',
    'Financing Cash Inflows'
  );
  const financingOutflowRows = buildFinancingRows(
    finOutflowItems,
    'cf-fin-out',
    'Financing Cash Outflows'
  );

  const sumItemsNet = (
    items: LineItemDefinition[],
    report: CalculatedReport | undefined
  ) =>
    items.reduce((sum, item) => {
      const val = report?.values[item.id] || 0;
      return sum + (item.isContra ? -Math.abs(val) : val);
    }, 0);

  return {
    operatingInflowRows: operatingIn.coreRows,
    extraOperatingInflowRows: operatingIn.extraRows,
    operatingOutflowRows: operatingOut.coreRows,
    extraOperatingOutflowRows: operatingOut.extraRows,
    investingInflowRows: investingIn.coreRows,
    extraInvestingInflowRows: investingIn.extraRows,
    investingOutflowRows: investingOut.coreRows,
    extraInvestingOutflowRows: investingOut.extraRows,
    financingInflowRows,
    financingOutflowRows,
    sumItemsNet,
  };
}
