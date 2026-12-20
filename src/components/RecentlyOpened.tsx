import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import type { Division } from '../types/fs';
import type { FinancialStatementType } from './FinancialStatementSidebar';
import { STATEMENT_CARDS } from './SidebarNav';

/**
 * "Recently opened" on the Encode page: the last few office / year / statement picks, one click
 * to go back to one. Region VI app; kept on this computer only (not in backups).
 */
const KEY = 'deped_ro6_recently_opened_v1';
const EVENT = 'deped-recently-opened';
const KEEP = 4;

export interface RecentPick {
  officeId: string;
  year: string;
  statement: FinancialStatementType;
}

function readRecent(): RecentPick[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function rememberRecent(pick: RecentPick): void {
  if (!pick.officeId || !pick.year) return;
  const same = (a: RecentPick) => a.officeId === pick.officeId && a.year === pick.year && a.statement === pick.statement;
  const list = readRecent();
  if (list[0] && same(list[0])) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([pick, ...list.filter((a) => !same(a))].slice(0, KEEP)));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* not important */
  }
}

export const RecentlyOpened: React.FC<{
  divisions: Division[];
  current: RecentPick;
  onPick: (pick: RecentPick) => void;
}> = ({ divisions, current, onPick }) => {
  const [list, setList] = useState<RecentPick[]>(readRecent);
  useEffect(() => {
    const update = () => setList(readRecent());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);

  const shown = list
    .filter(
      (p) =>
        divisions.some((d) => d.id === p.officeId) &&
        !(p.officeId === current.officeId && p.year === current.year && p.statement === current.statement)
    )
    .slice(0, 3);
  if (shown.length === 0) return null;

  return (
    <nav aria-label="Recently opened" className="no-print flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-th-muted">
        <History className="w-4 h-4" /> Recently opened:
      </span>
      {shown.map((p) => {
        const office = divisions.find((d) => d.id === p.officeId)?.name || p.officeId;
        const stmt = STATEMENT_CARDS.find((c) => c.id === p.statement)?.friendlyTitle || p.statement;
        return (
          <button
            key={`${p.officeId}-${p.year}-${p.statement}`}
            type="button"
            onClick={() => onPick(p)}
            className="px-3 py-1.5 rounded-full border border-th-border-strong bg-th-surface text-sm font-semibold text-th-text hover:bg-th-subtle-hover cursor-pointer"
          >
            {office} · FY {p.year} · {stmt}
          </button>
        );
      })}
    </nav>
  );
};
