import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLeaveConfirm } from './LeaveConfirm';
import { UnusualAmountsAsk } from './UnusualAmountsAsk';
import { Lock, Save, Search, X } from 'lucide-react';
import type { FinancialDataStore, LineItemDefinition } from '../types/fs';
import { calculateReport } from '../utils/calculations';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { setUnsavedWork } from '../utils/saveStatus';
import { IS_FUNDS_APP } from '../appVariant';
import { priorAttrs, unusualVsPrior } from '../utils/unusualAmount';

interface TypeAmountsModalProps {
  statementName: string;
  /** All accounts (for the balance check). */
  allLineItems: LineItemDefinition[];
  /** This statement's accounts that can be typed in. */
  items: LineItemDefinition[];
  officeId: string;
  officeName: string;
  year: string;
  isLocked: boolean;
  dataStore: FinancialDataStore;
  showBalanceCheck: boolean;
  onSave: (entries: { lineItemId: string; amount: number }[], removedIds: string[]) => void;
  onClose: () => void;
}

/**
 * "Type amounts": the statement's accounts laid out like the statement (grouped by
 * section and group), each with an amount box. Changed amounts turn yellow; Save keeps them.
 */
export const TypeAmountsModal: React.FC<TypeAmountsModalProps> = ({
  statementName,
  allLineItems,
  items,
  officeId,
  officeName,
  year,
  isLocked,
  dataStore,
  showBalanceCheck,
  onSave,
  onClose,
}) => {
  const saved = dataStore[year]?.[officeId] || {};
  // Region VI: last year's amounts, to catch an extra or missing digit
  const priorYear = String(Number(year) - 1);
  const prior: Record<string, number> = IS_FUNDS_APP ? {} : dataStore[priorYear]?.[officeId] || {};
  const [unusualAsk, setUnusualAsk] = useState<{ name: string; note: string }[] | null>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [onlyFilled, setOnlyFilled] = useState(false);

  const valueOf = (id: string): number | null => {
    if (id in text) return text[id].trim() === '' ? null : parseNumberInput(text[id]);
    const v = saved[id];
    return typeof v === 'number' && Math.abs(v) >= 0.005 ? v : null;
  };
  const isChanged = (id: string) => {
    if (!(id in text)) return false;
    const before = typeof saved[id] === 'number' && Math.abs(saved[id]) >= 0.005 ? saved[id] : null;
    const after = valueOf(id);
    return before === null ? after !== null : after === null || Math.abs(after - before) >= 0.005;
  };
  const changedIds = Object.keys(text).filter(isChanged);
  // Tell the top bar's "Saved" note about typed changes not saved yet
  useEffect(() => {
    setUnsavedWork('type-amounts', changedIds.length);
  }, [changedIds.length]);
  useEffect(() => () => setUnsavedWork('type-amounts', 0), []);

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    const visible = [...items]
      .sort((a, b) => a.order - b.order)
      .filter((i) => !q || i.name.toLowerCase().includes(q) || (i.uacs || '').includes(q) || i.group.toLowerCase().includes(q));
    const out: { heading: string; group: string; rows: LineItemDefinition[] }[] = [];
    visible.forEach((i) => {
      const heading = [i.section, i.subsection].filter(Boolean).join(' · ');
      const last = out[out.length - 1];
      if (last && last.heading === heading && last.group === i.group) last.rows.push(i);
      else out.push({ heading, group: i.group, rows: [i] });
    });
    return out;
  }, [items, q]);

  // Live balance check with the typed amounts
  const check = useMemo(() => {
    if (!showBalanceCheck) return null;
    const officeData = { ...saved };
    Object.keys(text).forEach((id) => {
      const v = valueOf(id);
      if (v === null) delete officeData[id];
      else officeData[id] = v;
    });
    const temp: FinancialDataStore = { ...dataStore, [year]: { ...(dataStore[year] || {}), [officeId]: officeData } };
    const r = calculateReport(allLineItems, temp, year, officeId);
    return { assets: r.totalAssets, liabEquity: r.totalLiabilities + r.totalEquity };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, showBalanceCheck, dataStore, year, officeId, allLineItems]);

  // Esc, ✕ or Cancel: if something was typed, ask first so it isn't lost by accident.
  // (RO Consolidation App: as before, Esc asks with the browser's question and ✕/Cancel close.)
  const leave = useLeaveConfirm(!IS_FUNDS_APP && changedIds.length > 0, onClose);
  const changedCount = changedIds.length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!IS_FUNDS_APP) leave.requestClose();
      else if (changedCount === 0 || window.confirm('Close without saving your changes?')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leave.requestClose, changedCount, onClose]);

  const handleSave = (checked = false) => {
    if (!checked && !IS_FUNDS_APP) {
      const odd = changedIds
        .map((id) => ({ id, note: unusualVsPrior(valueOf(id), prior[id], priorYear) }))
        .filter((x): x is { id: string; note: string } => Boolean(x.note))
        .map((x) => ({ name: items.find((i) => i.id === x.id)?.name || x.id, note: x.note }));
      if (odd.length > 0) {
        setUnusualAsk(odd);
        return;
      }
    }
    const entries: { lineItemId: string; amount: number }[] = [];
    const removed: string[] = [];
    changedIds.forEach((id) => {
      const v = valueOf(id);
      if (v === null) removed.push(id);
      else entries.push({ lineItemId: id, amount: v });
    });
    onSave(entries, removed);
  };

  const diff = check ? check.assets - check.liabEquity : 0;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs anim-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Type amounts for ${statementName}`}
        className="anim-pop w-full max-w-4xl max-h-[94vh] bg-th-surface border-2 border-th-border-strong rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-th-subtle border-b border-th-border flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-th-text">Type amounts</h3>
            <p className="text-sm text-th-muted">
              {statementName} · {officeName} · FY {year}
            </p>
          </div>
          <button
            type="button"
            onClick={leave.requestClose}
            aria-label="Close"
            className="p-2 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle-hover cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-th-border flex flex-wrap items-center gap-3">
          {isLocked ? (
            <span className="inline-flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-200">
              <Lock className="w-4 h-4" /> FY {year} is locked (finished). Unlock it in Settings → Finished years to change it.
            </span>
          ) : (
            <>
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-th-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find an account or UACS…"
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-th-input border border-th-border-strong text-sm text-th-text"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-th-text cursor-pointer">
                <input type="checkbox" checked={onlyFilled} onChange={(e) => setOnlyFilled(e.target.checked)} className="w-4 h-4" />
                Only accounts with amounts
              </label>
            </>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3">
          {groups.map((g, gi) => {
            const rows = onlyFilled ? g.rows.filter((i) => valueOf(i.id) !== null || i.id in text) : g.rows;
            if (rows.length === 0) return null;
            const showHeading = gi === 0 || groups[gi - 1].heading !== g.heading;
            return (
              <div key={`${g.heading}-${g.group}-${gi}`} className="mb-3">
                {showHeading && (
                  <div className="ridge-label text-th-accent-text mt-3 mb-1.5">{g.heading}</div>
                )}
                <div className="text-base font-bold text-th-text mb-1">{g.group}</div>
                <ul className="rounded-xl border border-th-border divide-y divide-th-border overflow-hidden">
                  {rows.map((i) => {
                    const v = i.id in text ? text[i.id] : valueOf(i.id) === null ? '' : formatAccounting(valueOf(i.id)!);
                    const changed = isChanged(i.id);
                    return (
                      <li key={i.id} className={`flex items-center gap-3 px-3 py-1.5 ${changed ? 'bg-yellow-100/70 dark:bg-yellow-900/25' : ''}`}>
                        <span className="flex-1 min-w-0 text-sm text-th-text">
                          {i.name}
                          {i.uacs && <span className="ml-1.5 text-xs font-mono text-th-muted">{i.uacs}</span>}
                          {i.isContra && <span className="ml-1.5 text-xs font-semibold text-th-muted">· contra</span>}
                        </span>
                        <input
                          value={v}
                          disabled={isLocked}
                          inputMode="decimal"
                          {...priorAttrs(prior[i.id], priorYear)}
                          onChange={(e) => setText((p) => ({ ...p, [i.id]: e.target.value }))}
                          onBlur={() =>
                            setText((p) => {
                              if (!(i.id in p) || p[i.id].trim() === '') return p;
                              return { ...p, [i.id]: formatAccounting(parseNumberInput(p[i.id])) };
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const inputs = Array.from(
                                (e.currentTarget.closest('[role=dialog]') as HTMLElement).querySelectorAll('input[inputmode=decimal]')
                              ) as HTMLInputElement[];
                              inputs[inputs.indexOf(e.currentTarget) + 1]?.focus();
                            }
                          }}
                          aria-label={`Amount for ${i.name}`}
                          placeholder="—"
                          className={`w-44 text-right font-mono text-sm px-2.5 py-1.5 rounded-lg bg-th-input border ${
                            changed ? 'border-amber-500 font-bold' : 'border-th-border-strong'
                          } text-th-text disabled:opacity-60`}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-th-border bg-th-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-th-text">
            {check ? (
              Math.abs(diff) < 0.01 ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-300">Balanced: Assets = Liabilities + Equity</span>
              ) : (
                <span className="font-bold text-amber-800 dark:text-amber-200">
                  Assets and Liabilities + Equity differ by ₱{formatAccounting(Math.abs(diff))}
                </span>
              )
            ) : null}
            <span className="ml-2 text-th-muted">
              {changedIds.length === 0 ? 'No changes yet.' : `${changedIds.length} change${changedIds.length === 1 ? '' : 's'}.`} Enter moves to the next box.
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={leave.requestClose}
              className="min-h-[42px] px-4 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isLocked || changedIds.length === 0}
              onClick={() => handleSave()}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save {changedIds.length > 0 ? changedIds.length : ''} change{changedIds.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>
      {leave.node}
      {unusualAsk && (
        <UnusualAmountsAsk
          items={unusualAsk}
          onBack={() => setUnusualAsk(null)}
          onSave={() => {
            setUnusualAsk(null);
            handleSave(true);
          }}
        />
      )}
    </div>,
    document.body
  );
};
