import { HierarchyMetaStore, StatementType } from '../types/fs';

export function getSectionMetaKey(
  statementType: StatementType | undefined,
  section: string
): string {
  return `sec::${statementType || 'position'}::${section}`;
}

export function getSubsectionMetaKey(
  statementType: StatementType | undefined,
  subsection: string
): string {
  return `sub::${statementType || 'position'}::${subsection}`;
}

export function getGroupMetaKey(
  statementType: StatementType | undefined,
  subsection: string,
  group: string
): string {
  return `grp::${statementType || 'position'}::${subsection}::${group}`;
}

export function getSubgroupMetaKey(
  statementType: StatementType | undefined,
  subsection: string,
  group: string,
  subgroup: string
): string {
  return `sgrp::${statementType || 'position'}::${subsection}::${group}::${subgroup}`;
}

export const DEFAULT_HIERARCHY_META: HierarchyMetaStore = {
  [getSectionMetaKey('position', 'ASSETS')]: { uacs: '1000000000' },
  [getGroupMetaKey('position', 'Current Assets', 'Cash and Cash Equivalents')]: {
    uacs: '1010000000',
  },
  [getSubgroupMetaKey('position', 'Current Assets', 'Cash and Cash Equivalents', 'Cash on Hand')]: {
    uacs: '1010100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Cash and Cash Equivalents',
    'Cash in Bank-Local Currency'
  )]: {
    uacs: '1010200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Cash and Cash Equivalents',
    'Cash in Bank-Foreign Currency'
  )]: {
    uacs: '1010300000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Cash and Cash Equivalents',
    'Treasury/Agency Cash Accounts'
  )]: {
    uacs: '1010400000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Cash and Cash Equivalents',
    'Cash Equivalents'
  )]: {
    uacs: '1010500000',
  },
  [getGroupMetaKey('position', 'Current Assets', 'Investments')]: {
    uacs: '1020000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Investments',
    'Financial Assets at Fair Value Through Surplus or Deficit'
  )]: {
    uacs: '1020100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Investments',
    'Financial Assets-Held to Maturity'
  )]: {
    uacs: '1020200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Investments',
    'Financial Assets-Others'
  )]: {
    uacs: '1020300000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Investments',
    'Investments in Government-Owned or Controlled Corporations'
  )]: {
    uacs: '1020400000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Investments',
    'Investments in Joint Ventures'
  )]: {
    uacs: '1020500000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Investments',
    'Sinking Fund'
  )]: {
    uacs: '1020700000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Investments',
    'Investments in Time Deposits'
  )]: {
    uacs: '1021100000',
  },
  [getGroupMetaKey('position', 'Current Assets', 'Receivables')]: {
    uacs: '1030000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Receivables',
    'Loans and Receivable Accounts'
  )]: {
    uacs: '1030100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Receivables',
    'Lease Receivable'
  )]: {
    uacs: '1030200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Receivables',
    'Inter-Agency Receivables'
  )]: {
    uacs: '1030300000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Receivables',
    'Intra-Agency Receivables'
  )]: {
    uacs: '1030400000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Receivables',
    'Other Receivables'
  )]: {
    uacs: '1039900000',
  },
  [getGroupMetaKey('position', 'Current Assets', 'Inventories')]: {
    uacs: '1040000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Inventories',
    'Inventory Held for Sale'
  )]: {
    uacs: '1040100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Inventories',
    'Inventory Held for Distribution'
  )]: {
    uacs: '1040200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Inventories',
    'Inventory Held for Manufacturing'
  )]: {
    uacs: '1040300000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Inventories',
    'Inventory Held for Consumption'
  )]: {
    uacs: '1040400000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Other Current Assets',
    'Advances'
  )]: {
    uacs: '1990100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Other Current Assets',
    'Prepayments'
  )]: {
    uacs: '1990200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Other Current Assets',
    'Deposits'
  )]: {
    uacs: '1990300000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Assets',
    'Other Current Assets',
    'Deferred Charges'
  )]: {
    uacs: '1990500000',
  },
  [getGroupMetaKey('position', 'Non-Current Assets', 'Investment Property')]: {
    uacs: '1050000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Investment Property',
    'Land and Buildings'
  )]: {
    uacs: '1050100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Investment Property',
    'Construction in Progress'
  )]: {
    uacs: '1059800000',
  },
  [getGroupMetaKey('position', 'Non-Current Assets', 'Property, Plant and Equipment')]: {
    uacs: '1060000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Land'
  )]: {
    uacs: '1060100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Land Improvements'
  )]: {
    uacs: '1060200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Infrastructure Assets'
  )]: {
    uacs: '1060300000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Buildings and Other Structures'
  )]: {
    uacs: '1060400000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Machinery and Equipment'
  )]: {
    uacs: '1060500000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Transportation Equipment'
  )]: {
    uacs: '1060600000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Furniture, Fixtures and Books'
  )]: {
    uacs: '1060700000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Leased Assets'
  )]: {
    uacs: '1060800000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Leased Assets Improvements'
  )]: {
    uacs: '1060900000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Heritage Assets'
  )]: {
    uacs: '1061100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Service Concession Tangible Assets'
  )]: {
    uacs: '1061200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Bearer Trees, Plants and Crops'
  )]: {
    uacs: '1061400000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Construction in Progress'
  )]: {
    uacs: '1069800000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Property, Plant and Equipment',
    'Other Property, Plant and Equipment'
  )]: {
    uacs: '1069900000',
  },
  [getGroupMetaKey('position', 'Non-Current Assets', 'Biological Assets')]: {
    uacs: '1070000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Biological Assets',
    'Bearer Biological Assets'
  )]: {
    uacs: '1070100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Biological Assets',
    'Consumable Biological Assets'
  )]: {
    uacs: '1070200000',
  },
  [getGroupMetaKey('position', 'Non-Current Assets', 'Intangible Assets')]: {
    uacs: '1080000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Intangible Assets',
    'Intangible Assets'
  )]: {
    uacs: '1080100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Intangible Assets',
    'Service Concession-Intangible Assets'
  )]: {
    uacs: '1080200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Intangible Assets',
    'Development in Progress'
  )]: {
    uacs: '1089800000',
  },
  [getSubgroupMetaKey(
    'position',
    'Non-Current Assets',
    'Other Non-Current Assets',
    'Other Assets'
  )]: {
    uacs: '1999900000',
  },
  [getSectionMetaKey('position', 'LIABILITIES')]: { uacs: '2000000000' },
  [getGroupMetaKey('position', 'Current Liabilities', 'Financial Liabilities')]: {
    uacs: '2010000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Financial Liabilities',
    'Payables'
  )]: {
    uacs: '2010100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Financial Liabilities',
    'Bills/Bonds/Loans Payable'
  )]: {
    uacs: '2010200000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Financial Liabilities',
    'Tax Refunds Payable'
  )]: {
    uacs: '2010300000',
  },
  [getGroupMetaKey('position', 'Current Liabilities', 'Inter-Agency Payables')]: {
    uacs: '2020000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Inter-Agency Payables',
    'Inter-Agency Payables'
  )]: {
    uacs: '2020100000',
  },
  [getGroupMetaKey('position', 'Current Liabilities', 'Intra-Agency Payables')]: {
    uacs: '2030000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Intra-Agency Payables',
    'Intra-Agency Payables'
  )]: {
    uacs: '2030100000',
  },
  [getGroupMetaKey('position', 'Current Liabilities', 'Trust Liabilities')]: {
    uacs: '2040000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Trust Liabilities',
    'Trust Liabilities'
  )]: {
    uacs: '2040100000',
  },
  [getGroupMetaKey('position', 'Current Liabilities', 'Deferred Credits/Unearned Revenue')]: {
    uacs: '2050000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Deferred Credits/Unearned Revenue',
    'Deferred Credits'
  )]: {
    uacs: '2050100000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Deferred Credits/Unearned Revenue',
    'Unearned Revenue'
  )]: {
    uacs: '2050200000',
  },
  [getGroupMetaKey('position', 'Current Liabilities', 'Provisions')]: {
    uacs: '2060000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Provisions',
    'Provisions'
  )]: {
    uacs: '2060100000',
  },
  [getGroupMetaKey('position', 'Current Liabilities', 'Other Payables')]: {
    uacs: '2990000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Current Liabilities',
    'Other Payables',
    'Other Payables'
  )]: {
    uacs: '2999900000',
  },
  [getSectionMetaKey('position', 'EQUITY')]: { uacs: '3000000000' },
  [getGroupMetaKey('position', 'Net Assets/Equity', 'Government Equity')]: {
    uacs: '3010000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Net Assets/Equity',
    'Government Equity',
    'Government Equity'
  )]: {
    uacs: '3010100000',
  },
  [getGroupMetaKey('position', 'Net Assets/Equity', 'Intermediate Accounts')]: {
    uacs: '3030000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Net Assets/Equity',
    'Intermediate Accounts',
    'Intermediate Accounts'
  )]: {
    uacs: '3030100000',
  },
  [getGroupMetaKey('position', 'Net Assets/Equity', 'Unrealized Gain/(Loss)')]: {
    uacs: '3050000000',
  },
  [getSubgroupMetaKey(
    'position',
    'Net Assets/Equity',
    'Unrealized Gain/(Loss)',
    'Unrealized Gain/(Loss)'
  )]: {
    uacs: '3050100000',
  },
  [getSectionMetaKey('performance', 'REVENUE')]: { uacs: '4000000000' },
  [getGroupMetaKey('performance', 'Revenue', 'Tax Revenue')]: {
    uacs: '4010000000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Tax Revenue',
    'Tax Revenue-Individual and Corporation'
  )]: {
    uacs: '4010100000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Tax Revenue',
    'Tax Revenue-Property'
  )]: {
    uacs: '4010200000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Tax Revenue',
    'Tax Revenue-Goods and Services'
  )]: {
    uacs: '4010300000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Tax Revenue',
    'Tax Revenue-Others'
  )]: {
    uacs: '4010400000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Tax Revenue',
    'Tax Revenue-Fines and Penalties'
  )]: {
    uacs: '4010500000',
  },
  [getGroupMetaKey('performance', 'Revenue', 'Service and Business Income')]: {
    uacs: '4020000000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Service and Business Income',
    'Service Income'
  )]: {
    uacs: '4020100000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Service and Business Income',
    'Business Income'
  )]: {
    uacs: '4020200000',
  },
  [getGroupMetaKey(
    'performance',
    'Transfers, Assistance and Subsidy',
    'Financial Assistance/Subsidy from NGAs, LGUs, GOCCs'
  )]: {
    uacs: '4030000000',
  },
  [getGroupMetaKey('performance', 'Revenue', 'Shares, Grants and Donations')]: {
    uacs: '4040000000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Shares, Grants and Donations',
    'Shares'
  )]: {
    uacs: '4040100000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Shares, Grants and Donations',
    'Donations'
  )]: {
    uacs: '4040200000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Revenue',
    'Shares, Grants and Donations',
    'Grants'
  )]: {
    uacs: '4040300000',
  },
  [getGroupMetaKey('performance', 'Revenue', 'Gains')]: {
    uacs: '4050000000',
  },
  [getGroupMetaKey(
    'performance',
    'Other Non-Operating Income',
    'Other Non-Operating Income'
  )]: {
    uacs: '4060000000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Other Non-Operating Income',
    'Other Non-Operating Income',
    'Sale of Assets'
  )]: {
    uacs: '4060100000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Other Non-Operating Income',
    'Other Non-Operating Income',
    'Reversal of Impairment Loss'
  )]: {
    uacs: '4060200000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Other Non-Operating Income',
    'Other Non-Operating Income',
    'Miscellaneous Income'
  )]: {
    uacs: '4069900000',
  },
  [getSectionMetaKey('performance', 'EXPENSES')]: { uacs: '5000000000' },
  [getGroupMetaKey('performance', 'Current Operating Expenses', 'Personnel Services')]: {
    uacs: '5010000000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Personnel Services',
    'Salaries and Wages'
  )]: {
    uacs: '5010100000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Personnel Services',
    'Other Compensation'
  )]: {
    uacs: '5010200000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Personnel Services',
    'Personnel Benefit Contributions'
  )]: {
    uacs: '5010300000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Personnel Services',
    'Other Personnel Benefits'
  )]: {
    uacs: '5010400000',
  },
  [getGroupMetaKey('performance', 'Current Operating Expenses', 'Maintenance and Other Operating Expenses')]: {
    uacs: '5020000000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Traveling Expenses'
  )]: {
    uacs: '5020100000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Training and Scholarship Expenses'
  )]: {
    uacs: '5020200000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Supplies and Materials Expenses'
  )]: {
    uacs: '5020300000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Utility Expenses'
  )]: {
    uacs: '5020400000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Communications Expenses'
  )]: {
    uacs: '5020500000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Awards/Rewards, Prizes and Indemnities'
  )]: {
    uacs: '5020600000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Survey, Research, Exploration and Development Expenses'
  )]: {
    uacs: '5020700000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Demolition/Relocation and Desilting/Drilling/Dredging Expenses'
  )]: {
    uacs: '5020800000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Generation, Transmission and Distribution Expenses'
  )]: {
    uacs: '5020900000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Confidential, Intelligence and Extraordinary Expenses'
  )]: {
    uacs: '5021000000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Professional Services'
  )]: {
    uacs: '5021100000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'General Services'
  )]: {
    uacs: '5021200000',
  },
  [getSubgroupMetaKey(
    'performance',
    'Current Operating Expenses',
    'Maintenance and Other Operating Expenses',
    'Repairs and Maintenance'
  )]: {
    uacs: '5021300000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Maintenance and Other Operating Expenses', 'Taxes, Insurance Premiums and Other Fees')]: {
    uacs: '5021500000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Maintenance and Other Operating Expenses', 'Labor and Wages')]: {
    uacs: '5021600000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Maintenance and Other Operating Expenses', 'Other Maintenance and Operating Expenses')]: {
    uacs: '5029900000',
  },
  [getGroupMetaKey('performance', 'Transfers, Assistance and Subsidy', 'Less: Financial Assistance/Subsidy to NGAs, LGUs, GOCCs')]: {
    uacs: '5021400000',
  },
  [getGroupMetaKey('performance', 'Current Operating Expenses', 'Financial Expenses')]: {
    uacs: '5030000000',
  },
  [getGroupMetaKey('performance', 'Current Operating Expenses', 'Direct Costs')]: {
    uacs: '5040000000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Direct Costs', 'Cost of Goods Manufactured')]: {
    uacs: '5040100000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Direct Costs', 'Cost of Sales')]: {
    uacs: '5040200000',
  },
  [getGroupMetaKey('performance', 'Current Operating Expenses', 'Non-Cash Expenses')]: {
    uacs: '5050000000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Non-Cash Expenses', 'Depreciation')]: {
    uacs: '5050100000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Non-Cash Expenses', 'Amortization')]: {
    uacs: '5050200000',
  },
  [getSubgroupMetaKey('performance', 'Current Operating Expenses', 'Non-Cash Expenses', 'Impairment Loss')]: {
    uacs: '5050300000',
  },
  [getGroupMetaKey('performance', 'Losses', 'Losses')]: {
    uacs: '5050400000',
  },
};

