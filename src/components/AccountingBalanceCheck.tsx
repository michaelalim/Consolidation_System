import React from 'react';
import { IS_FUNDS_APP } from '../appVariant';
import { formatAccounting } from '../utils/formatters';
import { CheckCircle2, AlertTriangle, Scale } from 'lucide-react';

interface AccountingBalanceCheckProps {
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  compact?: boolean;
}

export const AccountingBalanceCheck: React.FC<AccountingBalanceCheckProps> = ({
  totalAssets,
  totalLiabilities,
  totalEquity,
  compact = false,
}) => {
  const liabilitiesPlusEquity = totalLiabilities + totalEquity;
  const difference = Math.abs(totalAssets - liabilitiesPlusEquity);
  const isBalanced = difference < 0.01;

  if (compact) {
    return (
      <div
        className={`px-3.5 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 border transition-colors ${
          isBalanced
            ? 'bg-th-surface text-th-text border-th-border'
            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800'
        }`}
      >
        {isBalanced ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>
              Assets = Liabilities + Equity · <span className={`${IS_FUNDS_APP ? 'font-mono ' : ''}tabular-nums`}>Diff ₱0.00</span>
            </span>
          </>
        ) : (
          <>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Out of Balance · <span className={`${IS_FUNDS_APP ? 'font-mono ' : ''}tabular-nums`}>Diff ₱{formatAccounting(difference)}</span>
            </span>
          </>
        )}
      </div>
    );
  }

  // Region VI app: when the statement balances, one slim line is enough; the full box shows only when it does not.
  if (!IS_FUNDS_APP && isBalanced) {
    return (
      <div className="balance-strip flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-th-border bg-th-surface px-4 py-2.5 text-sm text-th-text">
        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> Balanced
        </span>
        <span className="tabular-nums">
          Assets ₱ {formatAccounting(totalAssets)} = Liabilities ₱ {formatAccounting(totalLiabilities)} + Equity ₱{' '}
          {formatAccounting(totalEquity)}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`border rounded-xl p-4 transition-colors ${
        isBalanced
          ? 'bg-th-surface border-th-border text-th-text'
          : 'bg-amber-50/70 dark:bg-amber-950/35 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-th-border">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-th-muted shrink-0" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-th-muted">
            Balance Check · Assets = Liabilities + Equity
          </h4>
        </div>
        {isBalanced ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4" /> Balanced
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" /> Out of Balance (₱{formatAccounting(difference)})
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3">
        <div>
          <div className="text-th-muted font-semibold text-[11px] uppercase tracking-wide">Assets</div>
          <div className={`text-base font-bold ${IS_FUNDS_APP ? 'font-mono ' : ''}tabular-nums text-th-text mt-0.5`}>
            ₱ {formatAccounting(totalAssets)}
          </div>
        </div>

        <div>
          <div className="text-th-muted font-semibold text-[11px] uppercase tracking-wide">Liabilities</div>
          <div className={`text-base font-bold ${IS_FUNDS_APP ? 'font-mono ' : ''}tabular-nums text-th-text mt-0.5`}>
            ₱ {formatAccounting(totalLiabilities)}
          </div>
        </div>

        <div>
          <div className="text-th-muted font-semibold text-[11px] uppercase tracking-wide">Equity</div>
          <div className={`text-base font-bold ${IS_FUNDS_APP ? 'font-mono ' : ''}tabular-nums text-th-text mt-0.5`}>
            ₱ {formatAccounting(totalEquity)}
          </div>
        </div>

        <div>
          <div className="text-th-muted font-semibold text-[11px] uppercase tracking-wide">Difference</div>
          <div
            className={`text-base font-bold ${IS_FUNDS_APP ? 'font-mono ' : ''}tabular-nums mt-0.5 ${
              isBalanced ? 'text-th-text' : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            ₱ {formatAccounting(difference)}
          </div>
        </div>
      </div>
    </div>
  );
};
