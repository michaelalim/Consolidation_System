import React, { useMemo, useState } from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { Division, FinancialDataStore, LineItemDefinition } from '../types/fs';
import type { FinancialStatementType } from './FinancialStatementSidebar';
import { STATEMENT_CARDS } from './SidebarNav';
import { formatAccounting } from '../utils/formatters';
import { getComparativeYear } from '../utils/yearUtils';

/**
 * Its own page, kept apart from the statements: lists the accounts of one office whose amount
 * changed sharply from last year. A big jump is often a typing mistake (a missing or extra
 * digit), so each one is worth checking against the source document.
 */
type Checked = Extract<FinancialStatementType, 'position' | 'performance' | 'cash_flows'>;
const CHECKED: Checked[] = ['position', 'performance', 'cash_flows'];
const THRESHOLDS = [25, 50, 100];
/** Changes smaller than this (in pesos) are never listed. */
const MIN_DIFFERENCE = 1000;

interface Props {
  divisions: Division[];
  lineItems: LineItemDefinition[];
  dataStore: FinancialDataStore;
  selectedDivisionId: string;
  selectedYear: string;
  onOpen: (statement: FinancialStatementType) => void;
}

interface Row {
  item: LineItemDefinition;
  statement: Checked;
  prior: number;
  current: number;
  label: string;
  size: number; // for sorting: bigger first
}

export const YearChangesView: React.FC<Props> = ({
  divisions,
  lineItems,
  dataStore,
  selectedDivisionId,
  selectedYear,
  onOpen,
}) => {
  const [threshold, setThreshold] = useState(50);
  const [statementFilter, setStatementFilter] = useState<Checked | 'all'>('all');
  const priorYear = getComparativeYear(selectedYear);
  const officeName = divisions.find((d) => d.id === selectedDivisionId)?.name || tw('This office');
  const current = dataStore[selectedYear]?.[selectedDivisionId] || {};
  const prior = dataStore[priorYear]?.[selectedDivisionId] || {};
  const hasPrior = Object.values(prior).some((v) => Math.abs(v || 0) >= 0.005);
  const hasCurrent = Object.values(current).some((v) => Math.abs(v || 0) >= 0.005);

  const rows = useMemo(() => {
    const out: Row[] = [];
    for (const item of lineItems) {
      const statement = (item.statementType || 'position') as Checked;
      if (!CHECKED.includes(statement) || item.id.startsWith('cf-sum-')) continue;
      if (statementFilter !== 'all' && statement !== statementFilter) continue;
      const a = prior[item.id] || 0;
      const b = current[item.id] || 0;
      const diff = Math.abs(b - a);
      if (diff < MIN_DIFFERENCE) continue;
      let label = '';
      let size = 0;
      if (Math.abs(a) < 0.005) {
        label = 'New this year';
        size = Number.MAX_SAFE_INTEGER / 2 + Math.abs(b);
      } else if (Math.abs(b) < 0.005) {
        label = 'Now zero';
        size = Number.MAX_SAFE_INTEGER / 2 + Math.abs(a);
      } else {
        const pct = ((b - a) / Math.abs(a)) * 100;
        if (Math.abs(pct) < threshold) continue;
        label = `${pct > 0 ? 'Up' : 'Down'} ${Math.round(Math.abs(pct)).toLocaleString('en-US')}%`;
        size = Math.abs(pct);
      }
      out.push({ item, statement, prior: a, current: b, label, size });
    }
    return out.sort((x, y) => y.size - x.size);
  }, [lineItems, prior, current, threshold, statementFilter]);

  const statementName = (id: FinancialStatementType) => STATEMENT_CARDS.find((c) => c.id === id)?.friendlyTitle || id;

  const segButton = (active: boolean) =>
    `min-h-[40px] px-4 text-sm font-bold rounded-md cursor-pointer ${
      active ? 'bg-th-primary text-th-primary-fg shadow-2xs' : 'text-th-muted hover:text-th-text'
    }`;

  return (
    <div className="space-y-5">
      <div className="civic-card p-5 sm:p-6 space-y-5">
        <p className="text-base text-th-text leading-relaxed max-w-3xl">
          Accounts of <strong>{officeName}</strong> whose FY {selectedYear} amount is very different from FY {priorYear}.
          A big change is often a typing mistake, such as a missing or extra digit. Check each one against your source document.
        </p>

        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          <div>
            <p className="text-sm font-bold text-th-text mb-1.5">Show changes bigger than</p>
            <div className="inline-flex p-1 bg-th-subtle border border-th-border rounded-lg" role="group">
              {THRESHOLDS.map((t) => (
                <button key={t} type="button" aria-pressed={threshold === t} onClick={() => setThreshold(t)} className={segButton(threshold === t)}>
                  {t}%
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="year-changes-statement" className="block text-sm font-bold text-th-text mb-1.5">
              Statement
            </label>
            <select
              id="year-changes-statement"
              value={statementFilter}
              onChange={(e) => setStatementFilter(e.target.value as Checked | 'all')}
              className="min-h-[44px] px-3 pr-8 text-base font-semibold bg-th-input border border-th-border-strong rounded-lg text-th-text cursor-pointer"
            >
              <option value="all">All three</option>
              {CHECKED.map((id) => (
                <option key={id} value={id}>
                  {statementName(id)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {!hasCurrent || !hasPrior ? (
        <div className="civic-card p-8 text-center text-base text-th-muted">
          Nothing to compare yet. {officeName} needs saved amounts for both FY {priorYear} and FY {selectedYear}.
        </div>
      ) : rows.length === 0 ? (
        <div className="civic-card p-8 flex flex-col items-center gap-3 text-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
          <p className="text-base font-bold text-th-text">No unusual changes found.</p>
          <p className="text-sm text-th-muted">Try a smaller percentage to see more.</p>
        </div>
      ) : (
        <>
          <p className="px-1 text-base text-th-muted">
            <strong className="text-th-text">{rows.length}</strong> {rows.length === 1 ? 'account' : 'accounts'} to check,
            biggest change first. Changes under ₱{MIN_DIFFERENCE.toLocaleString('en-US')} are not listed.
          </p>
          <div className="bg-th-surface border border-th-border rounded-2xl overflow-x-auto">
            <table className="app-table w-full min-w-[760px]">
              <thead>
                <tr>
                  <th className="text-left">Account</th>
                  {IS_FUNDS_APP ? (
                    <>
                      <th className="text-right">FY {priorYear}</th>
                      <th className="text-right">FY {selectedYear}</th>
                    </>
                  ) : (
                    <>
                      <th className="text-right">FY {selectedYear}</th>
                      <th className="text-right">FY {priorYear}</th>
                    </>
                  )}
                  <th className="text-left">Change</th>
                  <th className="text-right">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.item.id}>
                    <td>
                      <span className="block font-semibold text-th-text">{r.item.name}</span>
                      <span className="block text-sm text-th-muted">{statementName(r.statement)}</span>
                    </td>
                    {IS_FUNDS_APP && <td className="text-right font-mono tabular-nums">{formatAccounting(r.prior)}</td>}
                    <td className="text-right font-mono tabular-nums font-bold text-th-text">{formatAccounting(r.current)}</td>
                    {!IS_FUNDS_APP && <td className="text-right font-mono tabular-nums">{formatAccounting(r.prior)}</td>}
                    <td>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-100 text-sm font-bold whitespace-nowrap">
                        {r.label}
                      </span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => onOpen(r.statement)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg font-sans text-sm font-bold text-th-accent-text hover:bg-th-subtle cursor-pointer whitespace-nowrap"
                      >
                        Open report <ArrowRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
