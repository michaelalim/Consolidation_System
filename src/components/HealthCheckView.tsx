import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Stethoscope } from 'lucide-react';
import { tw } from '../appVariant';
import type { Division, FinancialDataStore, LineItemDefinition } from '../types/fs';
import type { FinancialStatementType } from './FinancialStatementSidebar';
import { buildCrossStatementAuditReport } from '../utils/auditChecks';
import { getLastBackup } from '../utils/backup';

/**
 * Settings → Data Health Check: one button that looks for common problems in the saved data
 * and lists them in plain words, each with what to do. It changes nothing by itself.
 */
interface Problem {
  key: string;
  text: React.ReactNode;
  fix: string;
  action?: { label: string; run: () => void };
}

interface Props {
  divisions: Division[];
  lineItems: LineItemDefinition[];
  dataStore: FinancialDataStore;
  onOpenReport: (officeId: string, year: string, statement: FinancialStatementType) => void;
  onOpenTab: (tab: 'transfer' | 'databank') => void;
}

const BACKUP_DAYS = 14;
const hasAmounts = (values: Record<string, number> | undefined) =>
  Object.values(values || {}).some((v) => typeof v === 'number' && Math.abs(v) >= 0.005);

export const HealthCheckView: React.FC<Props> = ({ divisions, lineItems, dataStore, onOpenReport, onOpenTab }) => {
  const [result, setResult] = useState<{ at: Date; problems: Problem[] } | null>(null);

  const run = () => {
    const problems: Problem[] = [];
    const officeName = new Map(divisions.map((d) => [d.id, d.name]));
    const years = Object.keys(dataStore).sort().reverse();

    // 1. Backup
    const last = getLastBackup();
    const days = last ? Math.floor((Date.now() - new Date(last.at).getTime()) / 86_400_000) : null;
    if (days === null || days > BACKUP_DAYS) {
      problems.push({
        key: 'backup',
        text: days === null ? 'No backup has been made on this computer.' : `The last backup was ${days} days ago.`,
        fix: 'Click Back up now at the top of this page and keep the file somewhere safe.',
      });
    }

    for (const year of years) {
      for (const [officeId, values] of Object.entries(dataStore[year] || {})) {
        if (!hasAmounts(values)) continue;
        // 2. Amounts kept for an office that is no longer in the list
        if (!officeName.has(officeId)) {
          problems.push({
            key: `gone-${year}-${officeId}`,
            text: (
              <>
                FY {year} has amounts saved for {tw('an office')} that is no longer in the list ({officeId}).
              </>
            ),
            fix: `Add the ${tw('office')} back in ${tw('Offices')}, or move its amounts with Move or Copy Data.`,
            action: { label: 'Move or Copy Data', run: () => onOpenTab('transfer') },
          });
          continue;
        }
        const name = officeName.get(officeId)!;
        // 3. Balance Sheet does not balance
        const report = buildCrossStatementAuditReport(lineItems, dataStore, year, officeId);
        const balance = report.checks.find((c) => c.id === 'equity_vs_assets_less_liab');
        if (balance?.currentYear.status === 'fail') {
          problems.push({
            key: `bal-${year}-${officeId}`,
            text: (
              <>
                <strong>{name}</strong>, FY {year}: the Balance Sheet does not balance (Total Net Assets/Equity is not
                Total Assets less Total Liabilities).
              </>
            ),
            fix: 'Open the Balance Sheet and compare it with the source document.',
            action: { label: 'Open Balance Sheet', run: () => onOpenReport(officeId, year, 'position') },
          });
        }
        // 4. Combined depreciation still to be broken down
        if (Math.abs(values.acc_dep_aggregated_ppe || 0) >= 0.005) {
          problems.push({
            key: `dep-${year}-${officeId}`,
            text: (
              <>
                <strong>{name}</strong>, FY {year}: depreciation is still one combined amount, so it is left out of the
                consolidated report.
              </>
            ),
            fix: 'Open the Balance Sheet and click Break down into PPE accounts.',
            action: { label: 'Open Balance Sheet', run: () => onOpenReport(officeId, year, 'position') },
          });
        }
      }
    }
    setResult({ at: new Date(), problems });
  };

  return (
    <div className="civic-card p-5 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-start gap-4 justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="p-2.5 bg-th-primary text-th-primary-fg rounded-xl shrink-0">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-th-text">Data Health Check</h2>
            <p className="text-base text-th-muted mt-0.5">
              Looks for common problems in every year: an old backup, amounts for a removed {tw('office')}, a Balance
              Sheet that does not balance, and depreciation still to be broken down. It changes nothing.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={run}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg text-base font-bold cursor-pointer"
        >
          {result ? 'Check again' : 'Check my data'}
        </button>
      </div>

      {result &&
        (result.problems.length === 0 ? (
          <div role="status" className="flex items-center gap-3 p-4 rounded-xl border border-emerald-500/50 bg-emerald-500/10">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-300" />
            <p className="text-base font-bold text-th-text">No problems found.</p>
          </div>
        ) : (
          <div role="status">
            <p className="text-base text-th-muted mb-2">
              <strong className="text-th-text">{result.problems.length}</strong>{' '}
              {result.problems.length === 1 ? 'thing' : 'things'} to look at:
            </p>
            <ol className="space-y-2">
              {result.problems.map((p, i) => (
                <li key={p.key} className="flex flex-wrap items-start gap-3 p-4 rounded-xl border border-amber-500/50 bg-amber-500/10">
                  <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" />
                  <div className="flex-1 min-w-[14rem]">
                    <p className="text-base text-th-text">
                      {i + 1}. {p.text}
                    </p>
                    <p className="text-sm text-th-muted mt-0.5">What to do: {p.fix}</p>
                  </div>
                  {p.action && (
                    <button
                      type="button"
                      onClick={p.action.run}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-sm font-bold text-th-accent-text hover:bg-th-subtle cursor-pointer whitespace-nowrap"
                    >
                      {p.action.label} <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
    </div>
  );
};
