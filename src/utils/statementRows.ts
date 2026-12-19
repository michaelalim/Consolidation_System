import { LineItemDefinition } from '../types/fs';
import type { EmptyLineChoices } from './displaySettings';

const GENERAL_ALLOWANCE_ID = 'allowance_impairment_other_receivables';

/** "Other Receivables" is presented as one entry with a single Net Value, not one per account. */
export const isOtherReceivablesGroup = (items: LineItemDefinition[]): boolean =>
  items.some((i) => i.subgroup === 'Other Receivables' || i.id === GENERAL_ALLOWANCE_ID);

const isImpairmentLoss = (item: LineItemDefinition): boolean =>
  !!item.isContra && item.name.startsWith('Accumulated Impairment Losses');

/** Marks the rows that belong to one account: its amount, deductions and Net Value. */
export const nextAccountBlock = (current: string, item: LineItemDefinition, isOneEntry: boolean): string =>
  current && (item.isContra || isOneEntry) ? current : item.id;

/**
 * The accounts of one subgroup in the order and selection the statements list them.
 *
 * Inventories: allowances with no amount are left out unless turned on in Settings → Display options.
 * Property, plant and equipment and similar assets: the same for "Accumulated Impairment Losses" lines.
 * Other Receivables: accounts first and allowances last, so one Net Value closes the whole group.
 * With zero rows hidden, only its general allowance line stays when it has no amount.
 * Other groups are returned unchanged.
 */
export const arrangeStatementRows = (
  items: LineItemDefinition[],
  hideZeroRows: boolean,
  showEmpty: EmptyLineChoices,
  hasAmount: (item: LineItemDefinition) => boolean
): LineItemDefinition[] => {
  if (items[0]?.group === 'Inventories') {
    return showEmpty.inventoryAllowances ? items : items.filter((i) => !i.isContra || hasAmount(i));
  }
  if (!isOtherReceivablesGroup(items)) {
    return showEmpty.impairmentLosses ? items : items.filter((i) => !isImpairmentLoss(i) || hasAmount(i));
  }
  const allowances = items.filter((i) => i.isContra);
  const general = allowances.find((i) => i.id === GENERAL_ALLOWANCE_ID) ?? allowances[allowances.length - 1];
  return [
    ...items.filter((i) => !i.isContra),
    ...allowances.filter((i) => !hideZeroRows || i === general || hasAmount(i)),
  ];
};
