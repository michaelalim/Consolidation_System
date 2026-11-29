import { StatementType } from '../types/fs';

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
