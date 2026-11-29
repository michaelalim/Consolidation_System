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
};

