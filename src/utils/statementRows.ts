import { LineItemDefinition } from '../types/fs';

const GENERAL_ALLOWANCE_ID = 'allowance_impairment_other_receivables';

/** "Other Receivables" is presented as one entry with a single Net Value, not one per account. */
export const isOtherReceivablesGroup = (items: LineItemDefinition[]): boolean =>
  items.some((i) => i.subgroup === 'Other Receivables' || i.id === GENERAL_ALLOWANCE_ID);

/**
 * The accounts of one subgroup in the order and selection the statements list them.
 *
 * Inventories: allowances with no amount are left out unless turned on in Settings → Display options.
 * Other Receivables: accounts first and allowances last, so one Net Value closes the whole group.
 * With zero rows hidden, only its general allowance line stays when it has no amount.
 * Other groups are returned unchanged.
 */
export const arrangeStatementRows = (
  items: LineItemDefinition[],
  hideZeroRows: boolean,
  showInventoryAllowances: boolean,
  hasAmount: (item: LineItemDefinition) => boolean
): LineItemDefinition[] => {
  if (items[0]?.group === 'Inventories') {
    return showInventoryAllowances ? items : items.filter((i) => !i.isContra || hasAmount(i));
  }
  if (!isOtherReceivablesGroup(items)) return items;
  const allowances = items.filter((i) => i.isContra);
  const general = allowances.find((i) => i.id === GENERAL_ALLOWANCE_ID) ?? allowances[allowances.length - 1];
  return [
    ...items.filter((i) => !i.isContra),
    ...allowances.filter((i) => !hideZeroRows || i === general || hasAmount(i)),
  ];
};
