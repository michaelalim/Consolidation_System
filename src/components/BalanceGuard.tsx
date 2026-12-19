import React, { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmModal } from './ConfirmModal';
import { formatAccounting } from '../utils/formatters';

interface BalanceTotals {
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
}

/**
 * Before printing or exporting, checks that the Balance Sheet balances
 * (Assets = Liabilities + Equity). If it doesn't, asks first, saying by how much.
 * `guard(action, what)` runs the action at once when it balances.
 */
export const useBalanceGuard = (totals: BalanceTotals, whose: string) => {
  const [pending, setPending] = useState<{ run: () => void; what: string } | null>(null);
  const liabPlusEquity = totals.totalLiabilities + totals.totalEquity;
  const difference = totals.totalAssets - liabPlusEquity;
  const balanced = Math.abs(difference) < 0.01;

  const guard = useCallback(
    (run: () => void, what: string) => {
      if (balanced) run();
      else setPending({ run, what });
    },
    [balanced]
  );

  const modal = pending
    ? createPortal(
        <ConfirmModal
          isOpen
          variant="warning"
          title="The Balance Sheet does not balance"
          message={`${whose}: Total Assets are ₱${formatAccounting(totals.totalAssets)}, but Liabilities + Equity are ₱${formatAccounting(
            liabPlusEquity
          )}, a difference of ₱${formatAccounting(Math.abs(difference))}. The ${pending.what} will show the amounts as they are. The Balance Check box above the Balance Sheet helps find the account that is off. Continue anyway?`}
          confirmLabel="Continue anyway"
          cancelLabel="Go back"
          onConfirm={() => {
            const run = pending.run;
            setPending(null);
            // Let the dialog close before a print window opens.
            window.setTimeout(run, 50);
          }}
          onCancel={() => setPending(null)}
        />,
        document.body
      )
    : null;

  return { guard, modal: modal as React.ReactNode, balanced };
};
