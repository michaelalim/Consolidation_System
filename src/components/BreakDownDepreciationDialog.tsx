import { selectOnFocus } from '../utils/selectOnFocus';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Plus, Split, X } from 'lucide-react';
import { LineItemDefinition } from '../types/fs';
import { AGGREGATED_ACCUMULATED_DEPRECIATION_ID } from '../data/defaultLineItems';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { IS_FUNDS_APP, tw } from '../appVariant';

/**
 * Moves a combined "Aggregated Accumulated Depreciation" amount into the right
 * Accumulated Depreciation accounts, one per kind of property. When all of it is placed,
 * the combined line becomes zero, the red notice goes away and the office counts in the
 * consolidated reports again. Totals do not change, so the Balance Sheet stays balanced.
 */
interface Props {
  isOpen: boolean;
  onClose: () => void;
  officeName: string;
  year: string;
  lineItems: LineItemDefinition[];
  /** Saved amounts of this office for this year. */
  saved: { [lineItemId: string]: number };
  onSave: (entries: { lineItemId: string; amount: number }[]) => void;
  /** Adds an account to the chart of accounts, right after afterId; returns its id. */
  onAddAccount?: (item: Omit<LineItemDefinition, 'id' | 'order'>, afterId?: string) => string;
  /** Heading of the "Saved now" column (in the upload review: "In this upload"). */
  savedLabel?: string;
  /** Note beside the buttons (default: you can undo right after saving). */
  afterSaveText?: string;
}

/** An account typed in this window; it is added only when the breakdown is saved. */
interface NewAccount {
  key: string;
  name: string;
  /** The property account it belongs to; the new line goes right under it. */
  costId: string;
}

const PPE = 'Property, Plant and Equipment';
const DEP_PREFIX = 'Accumulated Depreciation-';

interface Row {
  dep: LineItemDefinition;
  /** The property account the depreciation belongs to (for example Buildings). */
  cost: LineItemDefinition | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const BreakDownDepreciationDialog: React.FC<Props> = ({ isOpen, onClose, officeName, year, lineItems, saved, onSave, onAddAccount, savedLabel = 'Saved now', afterSaveText = 'You can undo right after saving.' }) => {
  const [inputs, setInputs] = useState<{ [id: string]: string }>({});
  const [showAll, setShowAll] = useState(false);
  const [newAccounts, setNewAccounts] = useState<NewAccount[]>([]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCostId, setNewCostId] = useState('');
  // Closing with amounts typed asks first, so nothing typed is lost by a stray Esc or ✕
  const [confirmLeave, setConfirmLeave] = useState(false);
  const closeRef = useRef<() => void>(() => {});

  const combinedRaw = saved[AGGREGATED_ACCUMULATED_DEPRECIATION_ID] || 0;
  const combined = Math.abs(combinedRaw);
  // Keep the sign the office's amounts are saved with (normally positive)
  const sign = combinedRaw < 0 ? -1 : 1;

  const rows = useMemo<Row[]>(() => {
    const ppe = lineItems
      .filter((i) => i.group === PPE)
      .sort((a, b) => a.order - b.order);
    const out: Row[] = [];
    let lastCost: LineItemDefinition | null = null;
    ppe.forEach((item) => {
      if (!item.isContra) {
        lastCost = item;
        return;
      }
      if (item.id === AGGREGATED_ACCUMULATED_DEPRECIATION_ID) return;
      if (!/^Accumulated Depreciation/i.test(item.name)) return;
      out.push({ dep: item, cost: lastCost });
    });
    return out;
  }, [lineItems]);

  // Property accounts (cost) a new depreciation account can belong to, by kind of property
  const ppeSorted = useMemo(
    () => lineItems.filter((i) => i.group === PPE).sort((a, b) => a.order - b.order),
    [lineItems]
  );
  const costAccounts = ppeSorted.filter((i) => !i.isContra && i.subgroup !== 'General');
  const costKinds = [...new Set(costAccounts.map((i) => i.subgroup || ''))];
  const costName = (id: string) => lineItems.find((i) => i.id === id)?.name || '';
  /** The last line under a property account (its depreciation and impairment lines), so a new one goes after them. */
  const lastLineUnder = (costId: string) => {
    const at = ppeSorted.findIndex((i) => i.id === costId);
    if (at < 0) return undefined;
    let last = ppeSorted[at];
    for (let k = at + 1; k < ppeSorted.length && ppeSorted[k].isContra && ppeSorted[k].id !== AGGREGATED_ACCUMULATED_DEPRECIATION_ID; k++) {
      last = ppeSorted[k];
    }
    return last;
  };

  const has = (id: string | undefined) => Boolean(id) && Math.abs(saved[id as string] || 0) >= 0.005;
  const usedRows = rows.filter((r) => has(r.dep.id) || has(r.cost?.id));
  const shownRows = showAll || usedRows.length === 0 ? rows : usedRows;

  useEffect(() => {
    if (!isOpen) return;
    setInputs({});
    setShowAll(false);
    setNewAccounts([]);
    setAdding(false);
    setNewName('');
    setNewCostId('');
    setConfirmLeave(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, year]);

  if (!isOpen) return null;

  // (RO Consolidation App: closes right away, as before)
  const typedSomething =
    !IS_FUNDS_APP &&
    (Object.values(inputs).some((v) => Math.abs(parseNumberInput(v || '')) >= 0.005) || newAccounts.length > 0);
  const requestClose = () => {
    if (confirmLeave) setConfirmLeave(false); // Esc on the question goes back to typing
    else if (typedSomething) setConfirmLeave(true);
    else onClose();
  };
  closeRef.current = requestClose;

  const addOf = (id: string) => round2(Math.abs(parseNumberInput(inputs[id] || '')));
  const placed = round2(
    rows.reduce((sum, r) => sum + addOf(r.dep.id), 0) + newAccounts.reduce((sum, a) => sum + addOf(a.key), 0)
  );
  const left = round2(combined - placed);
  const done = Math.abs(left) < 0.005;
  const over = left < -0.004;
  const money = (n: number) => `₱ ${formatAccounting(n, false)}`;

  const trimmedName = newName.trim();
  const nameTaken =
    lineItems.some((i) => i.name.toLowerCase() === `${DEP_PREFIX}${trimmedName}`.toLowerCase()) ||
    newAccounts.some((a) => a.name.toLowerCase() === `${DEP_PREFIX}${trimmedName}`.toLowerCase());
  const canAdd = trimmedName.length > 0 && Boolean(newCostId) && !nameTaken;
  const addNewAccount = () => {
    if (!canAdd) return;
    setNewAccounts((prev) => [...prev, { key: `new-${prev.length}-${Date.now()}`, name: `${DEP_PREFIX}${trimmedName}`, costId: newCostId }]);
    setAdding(false);
    setNewName('');
    setNewCostId('');
  };

  const amountInput = (id: string, label: string) => (
    <>
      <input
        id={`bd-${id}`}
        type="text"
        inputMode="decimal"
        placeholder="0.00"
        aria-label={label}
        value={inputs[id] ?? ''}
        onChange={(e) => setInputs((prev) => ({ ...prev, [id]: e.target.value }))}
        onFocus={selectOnFocus}
        className="w-44 px-3 py-2 text-base font-mono font-bold tabular-nums text-right bg-th-input border-2 border-th-border-strong focus:border-th-accent rounded-lg text-th-text focus:outline-hidden"
      />
      {!done && left > 0 && (
        <button
          type="button"
          onClick={() => putRestHere(id)}
          className="block ml-auto mt-1 text-sm font-bold text-th-accent-text hover:underline cursor-pointer"
        >
          Put the rest here
        </button>
      )}
    </>
  );

  const putRestHere = (id: string) => {
    const rest = round2(left + addOf(id));
    if (rest <= 0) return;
    setInputs((prev) => ({ ...prev, [id]: formatAccounting(rest, false) }));
  };

  const save = () => {
    const entries = rows
      .filter((r) => addOf(r.dep.id) >= 0.005)
      .map((r) => ({
        lineItemId: r.dep.id,
        amount: round2((saved[r.dep.id] || 0) + sign * addOf(r.dep.id)),
      }));
    if (onAddAccount) {
      newAccounts
        .filter((a) => addOf(a.key) >= 0.005)
        .forEach((a) => {
          const cost = lineItems.find((i) => i.id === a.costId);
          const id = onAddAccount(
            {
              name: a.name,
              section: 'ASSETS',
              subsection: 'Non-Current Assets',
              group: PPE,
              subgroup: cost?.subgroup,
              isContra: true,
              isCustom: true,
            },
            lastLineUnder(a.costId)?.id
          );
          entries.push({ lineItemId: id, amount: round2(sign * addOf(a.key)) });
        });
    }
    entries.push({ lineItemId: AGGREGATED_ACCUMULATED_DEPRECIATION_ID, amount: 0 });
    onSave(entries);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs anim-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="break-down-dep-title"
        className="anim-pop w-full max-w-3xl max-h-[92vh] flex flex-col bg-th-surface rounded-2xl shadow-2xl border-2 border-th-border overflow-hidden"
      >
        <div className="p-6 pb-4 flex items-start gap-4 border-b border-th-border">
          <div className="p-3 rounded-xl shrink-0 bg-red-50 dark:bg-red-950/70 text-red-700 dark:text-red-300 border-2 border-red-200 dark:border-red-900">
            <Split className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="break-down-dep-title" className="text-lg font-bold text-th-text">
              Break down the combined depreciation
            </h3>
            <p className="mt-1 text-sm text-th-muted">
              {officeName} · FY {year}
            </p>
            <p className="mt-3 text-base text-th-text leading-relaxed">
              Type how much of the combined amount belongs to each kind of property. When nothing is left to place,
              click <strong>Save breakdown</strong>: the red line goes away and{' '}
              {tw('the office')} is counted in the consolidated reports again. Totals stay the same.
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="text-th-muted hover:text-th-text p-1.5 rounded-lg cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-th-subtle border-b border-th-border">
          <div>
            <div className="text-sm text-th-muted">Combined amount</div>
            <div className="text-lg font-mono font-bold tabular-nums text-th-text">{money(combined)}</div>
          </div>
          <div>
            <div className="text-sm text-th-muted">Placed so far</div>
            <div className="text-lg font-mono font-bold tabular-nums text-th-text">{money(placed)}</div>
          </div>
          <div>
            <div className="text-sm text-th-muted">Left to place</div>
            <div
              className={`text-lg font-mono font-bold tabular-nums ${
                done ? 'text-emerald-700 dark:text-emerald-400' : over ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {done ? '₱ 0.00 ✓' : money(left)}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-3">
          <table className="w-full text-base">
            <thead>
              <tr className="text-left text-sm text-th-muted">
                <th className="py-2 pr-3 font-bold">Accumulated Depreciation account</th>
                <th className="py-2 px-3 font-bold text-right whitespace-nowrap">{savedLabel}</th>
                <th className="py-2 pl-3 font-bold text-right whitespace-nowrap">Add from combined</th>
              </tr>
            </thead>
            <tbody>
              {shownRows.map((r) => {
                const id = r.dep.id;
                return (
                  <tr key={id} className="border-t border-th-border align-top">
                    <td className="py-2.5 pr-3">
                      <label htmlFor={`bd-${id}`} className="font-bold text-th-text">
                        {r.dep.name.replace(/^Accumulated Depreciation\s*-\s*/i, '')}
                      </label>
                      {r.cost && has(r.cost.id) && (
                        <div className="text-sm text-th-muted">
                          Cost: <span className="font-mono tabular-nums">{money(Math.abs(saved[r.cost.id] || 0))}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-th-muted whitespace-nowrap">
                      {money(Math.abs(saved[id] || 0))}
                    </td>
                    <td className="py-2 pl-3 text-right">
                      {amountInput(id, r.dep.name.replace(/^Accumulated Depreciation\s*-\s*/i, ''))}
                    </td>
                  </tr>
                );
              })}
              {newAccounts.map((a) => (
                <tr key={a.key} className="border-t border-th-border align-top">
                  <td className="py-2.5 pr-3">
                    <label htmlFor={`bd-${a.key}`} className="font-bold text-th-text">
                      {a.name.slice(DEP_PREFIX.length)}
                    </label>
                    <div className="text-sm text-th-muted">
                      New account under {costName(a.costId)}.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setNewAccounts((prev) => prev.filter((x) => x.key !== a.key));
                          setInputs((prev) => ({ ...prev, [a.key]: '' }));
                        }}
                        className="font-bold text-th-accent-text hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-th-muted whitespace-nowrap">{money(0)}</td>
                  <td className="py-2 pl-3 text-right">{amountInput(a.key, a.name.slice(DEP_PREFIX.length))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {usedRows.length > 0 && usedRows.length < rows.length && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 text-sm font-bold text-th-accent-text hover:underline cursor-pointer"
            >
              {showAll ? tw('Show only the property this office has') : `Show all ${rows.length} property accounts`}
            </button>
          )}

          {onAddAccount && !adding && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-bold rounded-lg border-2 border-th-border-strong text-th-text bg-th-surface hover:bg-th-subtle-hover cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add an account not in the list
              </button>
            </div>
          )}
          {onAddAccount && adding && (
            <div className="mt-3 p-4 rounded-xl border-2 border-th-border bg-th-subtle space-y-3">
              <p className="text-sm font-bold text-th-text">Add an account not in the list (rare cases)</p>
              <div>
                <label htmlFor="bd-new-kind" className="block text-sm font-bold text-th-text mb-1">
                  Belongs to property account
                </label>
                <select
                  id="bd-new-kind"
                  value={newCostId}
                  onChange={(e) => {
                    setNewCostId(e.target.value);
                    if (!trimmedName) setNewName(costName(e.target.value));
                  }}
                  className="w-full px-3 py-2 text-base rounded-lg border-2 border-th-border-strong bg-th-input text-th-text focus:border-th-accent focus:outline-hidden"
                >
                  <option value="">Choose…</option>
                  {costKinds.map((kind) => (
                    <optgroup key={kind} label={kind}>
                      {costAccounts
                        .filter((c) => (c.subgroup || '') === kind)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
                <p className="mt-1 text-sm text-th-muted">The new line goes right under this account and is taken from its Net Value.</p>
              </div>
              <div>
                <label htmlFor="bd-new-name" className="block text-sm font-bold text-th-text mb-1">
                  Account name
                </label>
                <div className="flex items-stretch rounded-lg border-2 border-th-border-strong bg-th-input focus-within:border-th-accent overflow-hidden">
                  <span className="px-3 flex items-center text-base text-th-muted bg-th-subtle border-r border-th-border whitespace-nowrap">
                    {DEP_PREFIX}
                  </span>
                  <input
                    id="bd-new-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addNewAccount();
                      }
                    }}
                    autoFocus
                    placeholder="for example Solar Panels"
                    className="flex-1 min-w-0 px-3 py-2 text-base bg-transparent text-th-text focus:outline-hidden"
                  />
                </div>
                {nameTaken && <p className="mt-1 text-sm font-bold text-red-700 dark:text-red-400">This account is already in the list.</p>}
              </div>
              <p className="text-sm text-th-muted">
                The account is added to the list of accounts when you save the breakdown, for every {tw('office')}. You can rename or remove it in Settings → Accounts List.
              </p>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setAdding(false);
                    setNewName('');
                    setNewCostId('');
                  }}
                  className="px-4 py-2 text-sm font-bold rounded-lg border-2 border-th-border-strong text-th-text bg-th-surface hover:bg-th-subtle-hover cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canAdd}
                  onClick={addNewAccount}
                  className="px-4 py-2 text-sm font-bold rounded-lg bg-th-accent hover:bg-th-accent-hover text-th-accent-fg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add to this breakdown
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-th-subtle border-t border-th-border flex flex-wrap items-center justify-end gap-3">
          <p className="mr-auto text-sm text-th-muted">
            {over ? 'More than the combined amount is placed. Lower an amount.' : afterSaveText}
          </p>
          <button
            type="button"
            onClick={requestClose}
            className="px-5 py-2.5 text-base font-bold text-th-text bg-th-surface border-2 border-th-border-strong rounded-xl hover:bg-th-subtle-hover cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!done}
            onClick={save}
            className="px-5 py-2.5 text-base font-bold rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save breakdown
          </button>
        </div>
      </div>
      {confirmLeave && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 anim-overlay">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="leave-breakdown-title"
            aria-describedby="leave-breakdown-text"
            className="anim-pop w-full max-w-md bg-th-surface rounded-2xl shadow-2xl border-2 border-amber-500/70 p-6"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0">
                <h4 id="leave-breakdown-title" className="text-lg font-bold text-th-text">
                  Close without saving?
                </h4>
                <p id="leave-breakdown-text" className="mt-1 text-base text-th-muted">
                  The amounts you typed in this breakdown will be lost.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmLeave(false);
                  onClose();
                }}
                className="px-4 py-2.5 text-base font-bold text-red-700 dark:text-red-300 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                Close and lose them
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmLeave(false)}
                className="px-5 py-2.5 text-base font-bold rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-sm cursor-pointer"
              >
                Keep typing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
