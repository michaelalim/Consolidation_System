import { selectOnFocus } from '../utils/selectOnFocus';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { priorAttrs, unusualVsPrior } from '../utils/unusualAmount';
import { useLeaveConfirm } from './LeaveConfirm';
import { IS_FUNDS_APP } from '../appVariant';
import { AlertTriangle, X } from 'lucide-react';
import { formatAccounting, parseNumberInput } from '../utils/formatters';

/**
 * Correcting amounts straight on the Single Office Report.
 *
 * On purpose this takes several steps: a warning before correction mode turns on, a banner
 * while it is on, and for each amount a second screen that shows the old and new figures
 * before anything is saved. Amounts are normally typed or uploaded on Encode & Upload Data.
 */
interface CorrectionState {
  active: boolean;
  pick: (itemId: string) => void;
}

export const CorrectionContext = createContext<CorrectionState>({ active: false, pick: () => {} });

/** A current-year amount on the statement; clickable only while correction mode is on. */
export const CorrectableAmount: React.FC<{ itemId: string; children: React.ReactNode }> = ({ itemId, children }) => {
  const { active, pick } = useContext(CorrectionContext);
  if (!active) return <>{children}</>;
  return (
    <button
      type="button"
      onClick={() => pick(itemId)}
      title="Correct this amount"
      className="fs-num no-print -mx-1 px-1 rounded tabular-nums underline decoration-dashed decoration-amber-600 underline-offset-4 hover:bg-amber-100 hover:outline hover:outline-1 hover:outline-amber-600 cursor-pointer"
    >
      {children}
    </button>
  );
};

interface DialogProps {
  item: { id: string; name: string } | null;
  officeName: string;
  year: string;
  /** The amount saved now for this account (0 when nothing is saved). */
  savedAmount: number;
  /** Region VI: the same account's amount for the year before, to catch an extra or missing digit. */
  priorAmount?: number;
  onClose: () => void;
  onSave: (itemId: string, amount: number) => void;
}

export const CorrectAmountDialog: React.FC<DialogProps> = ({ item, officeName, year, savedAmount, priorAmount, onClose, onSave }) => {
  const [input, setInput] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const typedChange = Boolean(item) && Math.abs(Math.round(parseNumberInput(input) * 100) / 100 - savedAmount) >= 0.005;
  const leave = useLeaveConfirm(!IS_FUNDS_APP && typedChange, onClose, 'The amount you typed will be lost.');

  useEffect(() => {
    if (!item) return;
    setInput(formatAccounting(savedAmount, false));
    setReviewing(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave.requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // Only when a new account is picked
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  if (!item) return null;

  const newAmount = Math.round(parseNumberInput(input) * 100) / 100;
  const unchanged = Math.abs(newAmount - savedAmount) < 0.005;
  const money = (n: number) => `₱ ${formatAccounting(n, false)}`;
  const priorYear = String(Number(year) - 1);
  const unusual = IS_FUNDS_APP ? null : unusualVsPrior(newAmount, priorAmount, priorYear);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs anim-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="correct-amount-title"
        className="anim-pop w-full max-w-lg bg-th-surface rounded-2xl shadow-2xl border-2 border-th-border overflow-hidden"
      >
        <div className="p-6 flex items-start gap-4">
          <div className="p-3 rounded-xl shrink-0 bg-amber-50 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-2 border-amber-200 dark:border-amber-900">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="correct-amount-title" className="text-lg font-bold text-th-text">
              {reviewing ? 'Confirm the correction' : 'Correct an amount'}
            </h3>
            <p className="mt-1 text-sm text-th-muted">
              {officeName} · FY {year}
            </p>
            <p className="mt-3 text-base font-bold text-th-text break-words">{item.name}</p>

            {!reviewing ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-th-muted">
                  Saved now: <strong className="font-mono tabular-nums text-th-text">{money(savedAmount)}</strong>
                </p>
                <div>
                  <label htmlFor="correct-amount-input" className="block text-sm font-bold text-th-text mb-1.5">
                    Correct amount
                  </label>
                  <input
                    id="correct-amount-input"
                    type="text"
                    inputMode="decimal"
                    {...(IS_FUNDS_APP ? {} : priorAttrs(priorAmount, priorYear))}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onFocus={selectOnFocus}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !unchanged) {
                        e.preventDefault();
                        setReviewing(true);
                      }
                    }}
                    autoFocus
                    className="w-full px-3.5 py-2.5 text-lg font-mono font-bold tabular-nums text-right bg-th-input border-2 border-th-border-strong focus:border-th-accent rounded-xl text-th-text focus:outline-hidden"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border-2 border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-4 space-y-1.5 text-base">
                <div className="flex justify-between gap-4">
                  <span className="text-th-muted">From</span>
                  <span className="font-mono font-bold tabular-nums text-th-text">{money(savedAmount)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-th-muted">To</span>
                  <span className="font-mono font-bold tabular-nums text-th-text">{money(newAmount)}</span>
                </div>
                <div className="flex justify-between gap-4 pt-1.5 border-t border-amber-300 dark:border-amber-800">
                  <span className="text-th-muted">Difference</span>
                  <span className="font-mono font-bold tabular-nums text-th-text">{money(newAmount - savedAmount)}</span>
                </div>
                {unusual && (
                  <p data-unusual-amount="" className="pt-2 text-sm font-bold text-amber-800 dark:text-amber-200 leading-relaxed">
                    Please check: {unusual}
                  </p>
                )}
                <p className="pt-2 text-sm text-th-muted leading-relaxed">
                  This replaces the saved amount and changes every total and statement that uses it. You can undo it right after saving.
                </p>
              </div>
            )}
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

        <div className="px-6 py-4 bg-th-subtle border-t border-th-border flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => (reviewing ? setReviewing(false) : leave.requestClose())}
            className="px-5 py-2.5 text-base font-bold text-th-text bg-th-surface border-2 border-th-border-strong rounded-xl hover:bg-th-subtle-hover cursor-pointer"
          >
            {reviewing ? 'Back' : 'Cancel'}
          </button>
          {reviewing ? (
            <button
              type="button"
              onClick={() => {
                onSave(item.id, newAmount);
                onClose();
              }}
              className="px-5 py-2.5 text-base font-bold rounded-xl bg-amber-600 hover:bg-amber-700 text-white shadow-sm cursor-pointer"
            >
              Save correction
            </button>
          ) : (
            <button
              type="button"
              disabled={unchanged}
              onClick={() => setReviewing(true)}
              className="px-5 py-2.5 text-base font-bold rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Review
            </button>
          )}
        </div>
      </div>
      {leave.node}
    </div>,
    document.body
  );
};
