import { selectOnFocus } from '../utils/selectOnFocus';
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLeaveConfirm } from './LeaveConfirm';
import { IS_FUNDS_APP } from '../appVariant';
import { Pencil, X, Lock } from 'lucide-react';
import { NetAssetsSummary } from '../utils/netAssetsCalculations';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { EARLIEST_YEAR } from '../utils/yearUtils';

/**
 * Lets the user correct "Balance at January 1" on the Statement of Changes in Net Assets/Equity.
 *
 * FY 2024 (the first year) keeps its own January 1 amount, so it is changed directly.
 * From FY 2025 on, January 1 is always the previous year's December 31, so a correction is
 * recorded one of two ways: by changing the FY 2024 opening balance (every later year moves by
 * the same amount), or by putting the difference under "Prior period errors" for this year.
 */
export interface NetAssetsBalanceChange {
  year: string;
  lineItemId: 'na-beg-balance' | 'na-adj-prior-period-errors';
  amount: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  officeName: string;
  year: string;
  priorYear: string;
  summary: NetAssetsSummary;
  /** Total Net Assets/Equity on this year's Balance Sheet, or null when nothing is saved. */
  equityThisYear: number | null;
  /** Total Net Assets/Equity on the previous year's Balance Sheet, or null when nothing is saved. */
  equityPriorYear: number | null;
  /** The FY 2024 "Balance at January 1" as saved now. */
  firstYearOpening: number;
  lockedYears: Set<string>;
  onSave: (change: NetAssetsBalanceChange) => void;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const EditNetAssetsBalanceModal: React.FC<Props> = ({
  isOpen,
  onClose,
  officeName,
  year,
  priorYear,
  summary,
  equityThisYear,
  equityPriorYear,
  firstYearOpening,
  lockedYears,
  onSave,
}) => {
  const firstYear = String(EARLIEST_YEAR);
  const isFirstYear = Number(year) <= EARLIEST_YEAR;
  const [input, setInput] = useState('');
  const [method, setMethod] = useState<'opening' | 'prior_errors'>('opening');
  const typedChange =
    isOpen && Math.abs(Math.round(parseNumberInput(input) * 100) / 100 - Math.round(summary.january1Balance * 100) / 100) >= 0.005;
  const leave = useLeaveConfirm(!IS_FUNDS_APP && typedChange, onClose, 'The balance you typed will be lost.');

  useEffect(() => {
    if (!isOpen) return;
    setInput(formatAccounting(summary.january1Balance, false));
    setMethod('opening');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave.requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // Only when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // January 1 amount that makes December 31 here agree with this year's Balance Sheet
  const jan1MatchingThisYear =
    equityThisYear === null
      ? null
      : round2(equityThisYear - summary.totalBeginningAdjustments - (summary.december31Balance - summary.restatedBalance));

  const typed = round2(parseNumberInput(input));
  const difference = round2(typed - summary.january1Balance);
  const targetYear = isFirstYear || method === 'opening' ? firstYear : year;
  const isLocked = lockedYears.has(targetYear);

  const change = useMemo<NetAssetsBalanceChange>(() => {
    if (isFirstYear) return { year, lineItemId: 'na-beg-balance', amount: typed };
    if (method === 'opening') {
      return { year: firstYear, lineItemId: 'na-beg-balance', amount: round2(firstYearOpening + difference) };
    }
    return {
      year,
      lineItemId: 'na-adj-prior-period-errors',
      amount: round2(summary.priorPeriodErrors + difference),
    };
  }, [isFirstYear, method, year, firstYear, typed, firstYearOpening, difference, summary.priorPeriodErrors]);

  if (!isOpen) return null;

  const suggestion = (label: string, value: number) => (
    <button
      type="button"
      onClick={() => setInput(formatAccounting(value, false))}
      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-th-border-strong bg-th-surface hover:bg-th-subtle-hover text-left cursor-pointer"
    >
      <span className="text-sm font-semibold text-th-text">{label}</span>
      <span className="text-sm font-bold font-mono tabular-nums text-th-text whitespace-nowrap">
        ₱ {formatAccounting(value, false)} <span className="ml-1 font-sans text-th-accent-text">Use</span>
      </span>
    </button>
  );

  const radio = (value: 'opening' | 'prior_errors', title: string, detail: string) => (
    <label
      className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer ${
        method === value ? 'border-th-accent bg-th-subtle' : 'border-th-border'
      }`}
    >
      <input
        type="radio"
        name="na-jan1-method"
        checked={method === value}
        onChange={() => setMethod(value)}
        className="mt-1 w-4 h-4 shrink-0 accent-th-accent"
      />
      <span>
        <span className="block text-base font-bold text-th-text">{title}</span>
        <span className="block mt-0.5 text-sm text-th-muted leading-relaxed">{detail}</span>
      </span>
    </label>
  );

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs anim-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="na-jan1-title"
        className="anim-pop w-full max-w-xl max-h-[92vh] flex flex-col bg-th-surface rounded-2xl shadow-2xl border-2 border-th-border overflow-hidden"
      >
        <div className="p-6 pb-4 flex items-start gap-4">
          <div className="p-3 rounded-xl shrink-0 bg-th-subtle text-th-text border-2 border-th-border-strong">
            <Pencil className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h3 id="na-jan1-title" className="text-lg font-bold text-th-text">
              Edit Balance at January 1, {year}
            </h3>
            <p className="mt-1 text-sm text-th-muted">
              {officeName} · Statement of Changes in Net Assets/Equity
            </p>
          </div>
          <button
            type="button"
            onClick={leave.requestClose}
            className="text-th-muted hover:text-th-text p-1.5 rounded-lg cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pb-5 space-y-4 overflow-y-auto">
          <div className="rounded-xl border border-th-border bg-th-subtle/50 px-4 py-3 text-sm text-th-text leading-relaxed">
            Now: <strong className="font-mono tabular-nums">₱ {formatAccounting(summary.january1Balance, false)}</strong>
            {!isFirstYear && (
              <>
                {' '}
                <span className="text-th-muted">
                  (copied from the Balance at December 31, {priorYear}; this is how the statement works from FY{' '}
                  {Number(firstYear) + 1} on)
                </span>
              </>
            )}
          </div>

          <div>
            <label htmlFor="na-jan1-input" className="block text-sm font-bold text-th-text mb-1.5">
              Correct Balance at January 1, {year}
            </label>
            <input
              id="na-jan1-input"
              type="text"
              inputMode="decimal"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={selectOnFocus}
              autoFocus
              className="w-full px-3.5 py-2.5 text-lg font-mono font-bold tabular-nums text-right bg-th-input border-2 border-th-border-strong focus:border-th-accent rounded-xl text-th-text focus:outline-hidden"
            />
          </div>

          {(equityPriorYear !== null || jan1MatchingThisYear !== null) && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-th-muted">Figures from the Balance Sheet</p>
              {!isFirstYear &&
                equityPriorYear !== null &&
                suggestion(`Total Net Assets/Equity, December 31, ${priorYear}`, round2(equityPriorYear))}
              {jan1MatchingThisYear !== null &&
                suggestion(`Amount that makes December 31, ${year} match the ${year} Balance Sheet`, jan1MatchingThisYear)}
            </div>
          )}

          {!isFirstYear && difference !== 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-th-text">
                The change is ₱ {formatAccounting(difference, false)}. How should it be recorded?
              </p>
              {radio(
                'opening',
                `Correct the FY ${firstYear} opening balance`,
                `Changes Balance at January 1, ${firstYear}. ${
                  priorYear === firstYear
                    ? `The December 31, ${firstYear} balance`
                    : `Every December 31 from FY ${firstYear} to FY ${priorYear}`
                } moves by the same amount, and so does this January 1. Use this when the earlier figures were wrong.`
              )}
              {radio(
                'prior_errors',
                `Record it under "Prior period errors" for FY ${year}`,
                `Balance at January 1 stays as it is; the difference is added to Prior period errors, so the Restated Balance becomes ₱ ${formatAccounting(
                  round2(summary.restatedBalance + difference),
                  false
                )}. Earlier years are not changed.`
              )}
            </div>
          )}

          {isLocked && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-sm font-semibold text-amber-900 dark:text-amber-100">
              <Lock className="w-4 h-4 mt-0.5 shrink-0" />
              FY {targetYear} is locked. Unlock it in Settings before changing this.
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-th-subtle border-t border-th-border flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={leave.requestClose}
            className="px-5 py-2.5 text-base font-bold text-th-text bg-th-surface border-2 border-th-border-strong rounded-xl hover:bg-th-subtle-hover cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isLocked || difference === 0}
            onClick={() => {
              onSave(change);
              onClose();
            }}
            className="px-5 py-2.5 text-base font-bold rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save
          </button>
        </div>
      </div>
      {leave.node}
    </div>,
    document.body
  );
};
