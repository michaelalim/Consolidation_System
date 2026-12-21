import React, { useMemo, useState } from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
import { CheckCircle2, AlertTriangle, Minus, Lock, Printer, ClipboardCheck, Copy } from 'lucide-react';
import type { Division, FinancialDataStore, LineItemDefinition } from '../types/fs';
import type { FinancialStatementType } from './FinancialStatementSidebar';
import { STATEMENT_CARDS } from './SidebarNav';
import { BUDGET_COMPARISON_ALL_STORAGE_KEYS } from '../data/budgetComparisonLineItems';
import { buildCrossStatementAuditReport, type AuditCheckItem } from '../utils/auditChecks';
import { getComparativeYear } from '../utils/yearUtils';
import { setYearLocked, useLockedYears } from '../utils/lockedYears';

type CellStatus = 'done' | 'check' | 'missing';

/** Which statements each cross-statement check compares. */
const CHECK_STATEMENTS: Record<AuditCheckItem['id'], FinancialStatementType[]> = {
  sfp_accum_surplus_vs_na_ending: ['position', 'net_assets'],
  sfp_cash_vs_cf_ending: ['position', 'cash_flows'],
  equity_vs_assets_less_liab: ['position'],
  perf_surplus_vs_na_surplus: ['performance', 'net_assets'],
  na_beg_vs_prev_ending: ['net_assets'],
  cf_beg_vs_prev_ending: ['cash_flows'],
};
/** Checks that compare with last year's figures (only counted when last year was encoded). */
const PRIOR_YEAR_CHECKS = new Set<AuditCheckItem['id']>(['na_beg_vs_prev_ending', 'cf_beg_vs_prev_ending']);

const hasAmounts = (
  dataStore: FinancialDataStore,
  year: string,
  officeId: string,
  ids: string[]
) => {
  const office = dataStore[year]?.[officeId];
  if (!office) return false;
  return ids.some((id) => Math.abs(office[id] || 0) >= 0.005);
};

interface Props {
  divisions: Division[];
  lineItems: LineItemDefinition[];
  dataStore: FinancialDataStore;
  selectedYear: string;
  /** Opens one office's statement on the Single Office Report. */
  onOpen: (officeId: string, statement: FinancialStatementType) => void;
}

/**
 * One line per office, one box per statement for the chosen year:
 * ✓ saved and its checks pass, ⚠ saved but a check doesn't match, — nothing saved yet.
 */
export const StatusBoardView: React.FC<Props> = ({ divisions, lineItems, dataStore, selectedYear, onOpen }) => {
  const lockedYears = useLockedYears();
  const isLocked = lockedYears.has(selectedYear);

  const idsByStatement = useMemo(() => {
    const map = {} as Record<FinancialStatementType, string[]>;
    for (const card of STATEMENT_CARDS) map[card.id] = [];
    for (const item of lineItems) {
      const st = (item.statementType || 'position') as FinancialStatementType;
      if (map[st]) map[st].push(item.id);
    }
    // Each budget line is saved as three amounts (original, final, actual), not under its own id
    map.budget_comparison = BUDGET_COMPARISON_ALL_STORAGE_KEYS;
    return map;
  }, [lineItems]);

  const rows = useMemo(() => {
    const priorYear = getComparativeYear(selectedYear);
    return divisions.map((office) => {
      const saved = {} as Record<FinancialStatementType, boolean>;
      for (const card of STATEMENT_CARDS) {
        saved[card.id] = hasAmounts(dataStore, selectedYear, office.id, idsByStatement[card.id]);
      }
      const problems = {} as Record<FinancialStatementType, string[]>;
      for (const card of STATEMENT_CARDS) problems[card.id] = [];
      if (Object.values(saved).some(Boolean)) {
        // No check compares last year's budget, so a budget alone doesn't count as last year being encoded
        const priorSaved = STATEMENT_CARDS.some(
          (card) =>
            card.id !== 'budget_comparison' && hasAmounts(dataStore, priorYear, office.id, idsByStatement[card.id])
        );
        const report = buildCrossStatementAuditReport(lineItems, dataStore, selectedYear, office.id);
        for (const check of report.checks) {
          if (check.currentYear.status !== 'fail') continue;
          if (PRIOR_YEAR_CHECKS.has(check.id) && !priorSaved) continue;
          const involved = CHECK_STATEMENTS[check.id] || [];
          // Only flag a check once every statement it compares has been saved;
          // until then the box simply shows what is still missing.
          if (!involved.every((st) => saved[st])) continue;
          for (const st of involved) problems[st].push(check.title);
        }
      }
      const status = {} as Record<FinancialStatementType, CellStatus>;
      for (const card of STATEMENT_CARDS) {
        status[card.id] = !saved[card.id] ? 'missing' : problems[card.id].length ? 'check' : 'done';
      }
      const doneCount = STATEMENT_CARDS.filter((c) => status[c.id] === 'done').length;
      return { office, status, problems, doneCount };
    });
  }, [divisions, dataStore, selectedYear, idsByStatement, lineItems]);

  const total = STATEMENT_CARDS.length;
  const completeOffices = rows.filter((r) => r.doneCount === total).length;
  const startedOffices = rows.filter((r) => r.doneCount > 0 || Object.values(r.status).some((s) => s !== 'missing')).length;

  // Plain list of the offices still to finish, to paste into a message or email
  const notDone = rows.filter((r) => r.doneCount < total);
  const missingText = useMemo(() => {
    const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const lines = notDone.map(({ office, status }, i) => {
      const missing = STATEMENT_CARDS.filter((c) => status[c.id] === 'missing').map((c) => c.friendlyTitle);
      const toCheck = STATEMENT_CARDS.filter((c) => status[c.id] === 'check').map((c) => c.friendlyTitle);
      const parts = [
        missing.length ? `not yet submitted: ${missing.join(', ')}` : '',
        toCheck.length ? `to be checked: ${toCheck.join(', ')}` : '',
      ].filter(Boolean);
      return `${i + 1}. ${office.name}: ${parts.join('; ')}`;
    });
    return `${tw('Offices')} not yet complete for FY ${selectedYear} (as of ${today}):\n${lines.join('\n')}`;
  }, [notDone, selectedYear]);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copyMissing = async () => {
    try {
      await navigator.clipboard.writeText(missingText);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  // Every office complete and every check matching: time to lock the year
  const readyToLock = !isLocked && divisions.length > 0 && completeOffices === divisions.length;

  const cellClass: Record<CellStatus, string> = {
    done: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
    check: 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/50',
    // Region VI app: an empty box is a faint dash, so only finished and problem boxes stand out
    missing: IS_FUNDS_APP
      ? 'bg-th-subtle/40 text-th-muted border-th-border'
      : 'bg-transparent text-th-muted/70 border-transparent hover:border-th-border hover:bg-th-subtle',
  };
  const quiet = !IS_FUNDS_APP;

  return (
    <div className="space-y-5 status-board">
      <div className="bg-th-surface border border-th-border rounded-2xl p-5 flex flex-wrap items-center gap-4 justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <span className="p-2.5 rounded-xl bg-th-subtle text-th-accent-text shrink-0">
            <ClipboardCheck className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-th-text flex flex-wrap items-center gap-2">
              {tw('Status of every office')}, FY {selectedYear}
              {isLocked && (
                <span className="inline-flex items-center gap-1 text-sm font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">
                  <Lock className="w-3.5 h-3.5" /> Final
                </span>
              )}
            </h2>
            <p className="text-base text-th-muted mt-0.5">
              <strong className="text-th-text">{completeOffices}</strong> of {divisions.length} {tw('offices')} complete
              {' · '}
              <strong className="text-th-text">{divisions.length - startedOffices}</strong> not started. Click a box to
              open that statement.
            </p>
          </div>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          {notDone.length > 0 && (
            <button
              type="button"
              onClick={copyMissing}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-th-border-strong bg-th-surface hover:bg-th-subtle-hover text-base font-bold text-th-text cursor-pointer"
            >
              <Copy className="w-4 h-4" /> {copyState === 'copied' ? 'Copied' : tw('Copy list of offices not done')}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-th-border-strong bg-th-surface hover:bg-th-subtle-hover text-base font-bold text-th-text cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print checklist
          </button>
        </div>
      </div>

      {copyState === 'copied' && (
        <p role="status" className="no-print px-1 text-base text-th-muted">
          The list of {notDone.length} {tw(notDone.length === 1 ? 'office' : 'offices')} is copied. Paste it into a message or
          email (Ctrl+V).
        </p>
      )}
      {copyState === 'failed' && (
        <div className="no-print bg-th-surface border border-th-border rounded-2xl p-4">
          <label htmlFor="missing-list" className="block text-base font-bold text-th-text">
            Copying was blocked. Select the text below and copy it (Ctrl+C):
          </label>
          <textarea
            id="missing-list"
            readOnly
            value={missingText}
            rows={Math.min(10, notDone.length + 2)}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-2 w-full px-3 py-2 text-base bg-th-input border-2 border-th-border-strong rounded-xl text-th-text"
          />
        </div>
      )}

      {readyToLock && (
        <div
          role="status"
          className="no-print flex flex-wrap items-center gap-4 justify-between bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-500/60 rounded-2xl p-5"
        >
          <div className="flex items-start gap-3 min-w-0">
            <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-700 dark:text-emerald-300" />
            <div className="min-w-0">
              <p className="text-lg font-bold text-th-text">{tw('Every office')} is complete for FY {selectedYear}.</p>
              <p className="text-base text-th-muted">
                Lock the year so its amounts cannot be changed by accident. You can unlock it later in Settings →
                Finished years.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setYearLocked(selectedYear, true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-base font-bold cursor-pointer"
          >
            <Lock className="w-4 h-4" /> Lock FY {selectedYear}
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-th-muted px-1">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Saved and checks match
        </span>
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Saved, but a check doesn't match
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Minus className="w-4 h-4" /> Nothing saved yet
        </span>
      </div>

      <div className="bg-th-surface border border-th-border rounded-2xl overflow-x-auto">
        <table className={`app-table w-full ${quiet ? 'status-board min-w-[680px]' : 'min-w-[820px]'}`}>
          <thead>
            <tr>
              <th className="text-left">{tw('Office')}</th>
              {STATEMENT_CARDS.map((c) => (
                <th key={c.id} className="text-center">
                  {c.friendlyTitle}
                </th>
              ))}
              <th className="text-center">Done</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ office, status, problems, doneCount }) => (
              <tr key={office.id}>
                <td className={`font-semibold text-th-text${quiet ? ' whitespace-nowrap' : ''}`}>{office.name}</td>
                {STATEMENT_CARDS.map((c) => {
                  const s = status[c.id];
                  const title =
                    s === 'done'
                      ? `${c.friendlyTitle}: saved, checks match`
                      : s === 'check'
                        ? `${c.friendlyTitle}: doesn't match — ${problems[c.id].join('; ')}`
                        : `${c.friendlyTitle}: nothing saved yet`;
                  return (
                    <td key={c.id} className="text-center">
                      <button
                        type="button"
                        onClick={() => onOpen(office.id, c.id)}
                        title={title}
                        aria-label={`${office.name}, ${title}`}
                        className={`inline-flex items-center justify-center gap-1.5 ${quiet ? 'min-w-[76px]' : 'min-w-[92px]'} min-h-[38px] px-2 rounded-lg border text-sm font-bold cursor-pointer hover:brightness-110 ${cellClass[s]}`}
                      >
                        {s === 'done' && <CheckCircle2 className="w-4 h-4" />}
                        {s === 'check' && <AlertTriangle className="w-4 h-4" />}
                        {s === 'missing' && <Minus className="w-4 h-4" />}
                        {s === 'done' ? 'Done' : s === 'check' ? 'Check' : quiet ? '' : 'Missing'}
                      </button>
                    </td>
                  );
                })}
                <td className={`text-center font-bold text-th-text ${quiet ? 'tabular-nums whitespace-nowrap' : 'font-mono'}`}>
                  {doneCount}/{total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
