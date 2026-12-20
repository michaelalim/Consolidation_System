import React from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';

/**
 * Asked before saving when a typed amount is 10 times bigger or smaller than the same account
 * last year. "Go back and check" is the default answer.
 */
export const UnusualAmountsAsk: React.FC<{
  items: { name: string; note: string }[];
  onBack: () => void;
  onSave: () => void;
}> = ({ items, onBack, onSave }) =>
  createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 anim-overlay no-print">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unusual-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onBack();
          }
        }}
        className="anim-pop w-full max-w-lg bg-th-surface rounded-2xl shadow-2xl border-2 border-amber-500/70 p-6"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="min-w-0">
            <h4 id="unusual-title" className="text-lg font-bold text-th-text">
              {items.length === 1 ? 'Please check this amount' : `Please check these ${items.length} amounts`}
            </h4>
            <p className="mt-1 text-base text-th-muted">
              {items.length === 1 ? 'It is' : 'They are'} much bigger or smaller than last year. If it is right, save it anyway.
            </p>
          </div>
        </div>
        <ul className="mt-4 max-h-64 overflow-y-auto space-y-2">
          {items.map((x, i) => (
            <li key={i} className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 px-3 py-2">
              <div className="text-base font-bold text-th-text">{x.name}</div>
              <div className="text-sm text-th-muted">{x.note}</div>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onSave}
            className="px-4 py-2.5 text-base font-bold text-th-text rounded-xl border border-th-border-strong hover:bg-th-subtle-hover cursor-pointer"
          >
            Save anyway
          </button>
          <button
            type="button"
            autoFocus
            onClick={onBack}
            className="px-5 py-2.5 text-base font-bold rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-sm cursor-pointer"
          >
            Go back and check
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
