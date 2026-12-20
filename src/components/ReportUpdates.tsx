import React, { useEffect, useMemo, useState } from 'react';
import { History, Info, X } from 'lucide-react';
import { IS_FUNDS_APP } from '../appVariant';
import type { FinancialDataStore } from '../types/fs';
import { readHistory } from '../utils/changeHistory';

/** When each office's report was last opened on this computer: { "year|office": ISO date } */
export const REPORT_LAST_SEEN_KEY = 'deped_ro6_report_last_seen_v1';

function readSeen(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(REPORT_LAST_SEEN_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
function markSeen(key: string) {
  try {
    localStorage.setItem(REPORT_LAST_SEEN_KEY, JSON.stringify({ ...readSeen(), [key]: new Date().toISOString() }));
  } catch {
    // storage blocked: the next visit simply shows no "changed since" line
  }
}

const hasAmounts = (data: FinancialDataStore, year: string, office: string) =>
  Object.values(data[year]?.[office] || {}).some((v) => typeof v === 'number' && Math.abs(v) >= 0.005);

interface Props {
  dataStore: FinancialDataStore;
  year: string;
  priorYear: string;
  officeId: string;
  officeName: string;
  onOpenHistory?: () => void;
  /** Switches to the earlier year and opens Encode & Upload Data. */
  onEncodePriorYear?: () => void;
}

/**
 * Two short notices above an office's report (Region VI app only):
 * how many amounts changed since this report was last opened, and, when the earlier-year
 * column is empty, how to fill it.
 */
export const ReportUpdates: React.FC<Props> = (props) => (IS_FUNDS_APP ? null : <RegionReportUpdates {...props} />);

const RegionReportUpdates: React.FC<Props> = ({
  dataStore,
  year,
  priorYear,
  officeId,
  officeName,
  onOpenHistory,
  onEncodePriorYear,
}) => {
  const key = `${year}|${officeId}`;
  // Worked out once when the report is opened, then this visit counts as seen
  const [since, setSince] = useState<{ key: string; at: string; count: number } | null>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const at = readSeen()[key];
    let count = 0;
    if (at) {
      for (const action of readHistory()) {
        if (action.t <= at) break; // newest first
        for (const [y, d] of action.lines) if (y === year && d === officeId) count++;
      }
    }
    setSince(at ? { key, at, count } : null);
    setDismissed(false);
    markSeen(key);
    // Leaving the report also counts as seen, so changes made while looking at it are not reported later
    return () => markSeen(key);
  }, [key, year, officeId]);

  const priorEmpty = useMemo(
    () => hasAmounts(dataStore, year, officeId) && !hasAmounts(dataStore, priorYear, officeId),
    [dataStore, year, priorYear, officeId]
  );

  const showChanges = !dismissed && since && since.key === key && since.count > 0;
  if (!showChanges && !priorEmpty) return null;

  const when = since
    ? new Date(since.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';

  return (
    <div className="no-print space-y-2 mb-3">
      {showChanges && (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 rounded-xl border border-th-border bg-th-surface text-base text-th-text">
          <History className="w-5 h-5 shrink-0 text-th-accent-text" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <strong>
              {since!.count.toLocaleString()} {since!.count === 1 ? 'amount' : 'amounts'}
            </strong>{' '}
            of FY {year} changed since you last opened this report ({when}).
          </span>
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[40px] px-3 rounded-lg text-sm font-bold text-th-accent-text hover:bg-th-subtle cursor-pointer"
            >
              See what changed
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Hide this message"
            className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {priorEmpty && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 rounded-xl border border-sky-400/60 bg-sky-50 dark:bg-sky-950/40 text-base text-th-text">
          <Info className="w-5 h-5 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            The <strong>FY {priorYear}</strong> column is empty for {officeName}. Upload this office's Excel file again: its
            FY {priorYear} column fills it in. Or type the amounts for FY {priorYear}.
          </span>
          {onEncodePriorYear && (
            <button
              type="button"
              onClick={onEncodePriorYear}
              className="min-h-[40px] px-3 rounded-lg text-sm font-bold text-th-accent-text hover:bg-th-subtle cursor-pointer"
            >
              Encode FY {priorYear}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
