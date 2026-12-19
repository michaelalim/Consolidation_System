import React, { useMemo, useState } from 'react';
import { tw } from '../appVariant';
import { ChevronDown, ChevronRight, History, Search } from 'lucide-react';
import type { Division, LineItemDefinition } from '../types/fs';
import { formatAccounting } from '../utils/formatters';
import { clearHistory, useHistory } from '../utils/changeHistory';
import { ConfirmModal } from './ConfirmModal';

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const amount = (v: number | null) => (v === null ? '—' : formatAccounting(v));

/** Settings → Change History: every change to saved amounts, newest first. */
export const ChangeHistoryView: React.FC<{ divisions: Division[]; lineItems: LineItemDefinition[] }> = ({
  divisions,
  lineItems,
}) => {
  const log = useHistory();
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const officeName = useMemo(() => new Map(divisions.map((d) => [d.id, d.name])), [divisions]);
  const account = useMemo(() => new Map(lineItems.map((i) => [i.id, i])), [lineItems]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      log
        .map((a, idx) => ({ a, idx }))
        .filter(({ a }) => {
          if (!q) return true;
          if (a.source.toLowerCase().includes(q)) return true;
          return a.lines.some(
            ([y, d, i]) =>
              y.includes(q) ||
              (officeName.get(d) || d).toLowerCase().includes(q) ||
              (account.get(i)?.name || i).toLowerCase().includes(q) ||
              (account.get(i)?.uacs || '').includes(q)
          );
        })
        .slice(0, 300),
    [log, q, officeName, account]
  );

  return (
    <div className="civic-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-th-primary text-th-primary-fg shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-th-text">Change History</h3>
            <p className="text-sm text-th-muted">
              Every change to saved amounts on this computer, newest first. It is included in backups.
            </p>
          </div>
        </div>
        {log.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[38px] px-3.5 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text hover:bg-th-subtle-hover cursor-pointer"
          >
            Clear history
          </button>
        )}
      </div>

      {log.length === 0 ? (
        <div className="rounded-xl border border-dashed border-th-border-strong p-8 text-center text-th-muted">
          <History className="w-8 h-8 mx-auto mb-2 opacity-60" />
          <div className="text-base font-semibold text-th-text">No changes recorded yet</div>
          <div className="text-sm mt-1">Saving an upload, typing an amount or restoring a backup will show up here.</div>
        </div>
      ) : (
        <>
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-th-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tw('Search by office, account, UACS or year…')}
              className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-th-input border border-th-border-strong text-sm text-th-text"
            />
          </div>
          <ul className="space-y-2">
            {shown.map(({ a, idx }) => {
              const offices = Array.from(new Set(a.lines.map((l) => officeName.get(l[1]) || l[1])));
              const years = Array.from(new Set(a.lines.map((l) => l[0]))).sort();
              const isOpen = Boolean(open[idx]);
              return (
                <li key={`${a.t}-${idx}`} className="rounded-xl border border-th-border bg-th-surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpen((p) => ({ ...p, [idx]: !p[idx] }))}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-th-subtle cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    {isOpen ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold text-th-text">{a.source}</span>
                      <span className="block text-sm text-th-muted">
                        {offices.length <= 2 ? offices.join(', ') : `${offices.length} ${tw('offices')}`} · FY {years.join(', ')} ·{' '}
                        {a.lines.length} amount{a.lines.length === 1 ? '' : 's'}
                      </span>
                    </span>
                    <span className="text-sm text-th-muted whitespace-nowrap">{when(a.t)}</span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-th-border overflow-x-auto max-h-[420px]">
                      <table className="app-table w-full text-sm">
                        <thead>
                          <tr>
                            <th>{tw('Office')}</th>
                            <th>FY</th>
                            <th>Account</th>
                            <th className="num">Before</th>
                            <th className="num">After</th>
                          </tr>
                        </thead>
                        <tbody>
                          {a.lines.slice(0, 500).map(([y, d, i, from, to], k) => (
                            <tr key={k}>
                              <td>{officeName.get(d) || d}</td>
                              <td>{y}</td>
                              <td>
                                {account.get(i)?.name || i}
                                {account.get(i)?.uacs && (
                                  <span className="ml-1.5 text-xs font-mono text-th-muted">{account.get(i)!.uacs}</span>
                                )}
                              </td>
                              <td className="num">{amount(from)}</td>
                              <td className="num font-bold">{amount(to)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {a.lines.length > 500 && (
                        <p className="px-4 py-2 text-sm text-th-muted">…and {a.lines.length - 500} more.</p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ConfirmModal
        isOpen={confirmClear}
        title="Clear the change history?"
        message="This removes the list of past changes on this computer. Your saved amounts are not touched."
        confirmLabel="Yes, clear history"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          clearHistory();
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
};
