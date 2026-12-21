import { useEffect, useState } from 'react';
import type { FinancialDataStore } from '../types/fs';
import { IS_FUNDS_APP } from '../appVariant';

/**
 * Change history: every change to saved amounts, with where it came from.
 * Kept on this computer (and in backups, since the key starts with deped_ro6_).
 */
export const HISTORY_KEY = 'deped_ro6_change_log_v1';
const EVENT = 'deped-ro6:history-changed';
/** Oldest actions are dropped once the log holds more than this many changed amounts. */
const MAX_LINES = 30000;
/** Region VI app: changes older than this are dropped, so the history cannot fill the storage. */
const KEEP_DAYS = 2 * 365;
const tooOld = (a: ChangeAction) =>
  !IS_FUNDS_APP && Date.now() - new Date(a.t).getTime() > KEEP_DAYS * 24 * 60 * 60 * 1000;

/** [year, officeId, accountId, from, to] — null means "no amount". */
export type ChangeLine = [string, string, string, number | null, number | null];

export interface ChangeAction {
  /** When it happened (ISO date). */
  t: string;
  /** What did it, in plain words ("Saved from Encode & Upload", "Typed an amount", …). */
  source: string;
  lines: ChangeLine[];
}

export function readHistory(): ChangeAction[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

const num = (v: unknown): number | null => (typeof v === 'number' && Math.abs(v) >= 0.005 ? v : null);

/** Every amount that differs between two versions of the saved data. */
export function diffStores(prev: FinancialDataStore, next: FinancialDataStore): ChangeLine[] {
  const lines: ChangeLine[] = [];
  const years = new Set([...Object.keys(prev || {}), ...Object.keys(next || {})]);
  years.forEach((y) => {
    const pY = prev?.[y] || {};
    const nY = next?.[y] || {};
    if (pY === nY) return;
    const offices = new Set([...Object.keys(pY), ...Object.keys(nY)]);
    offices.forEach((d) => {
      const pD = pY[d] || {};
      const nD = nY[d] || {};
      if (pD === nD) return;
      const items = new Set([...Object.keys(pD), ...Object.keys(nD)]);
      items.forEach((i) => {
        const a = num(pD[i]);
        const b = num(nD[i]);
        if (a === b || (a !== null && b !== null && Math.abs(a - b) < 0.005)) return;
        lines.push([y, d, i, a, b]);
      });
    });
  });
  return lines;
}

export function recordHistory(source: string, lines: ChangeLine[]) {
  if (lines.length === 0) return;
  try {
    const log = [{ t: new Date().toISOString(), source, lines }, ...readHistory()];
    let total = 0;
    const kept: ChangeAction[] = [];
    for (const a of log) {
      if (tooOld(a)) break;
      total += a.lines.length;
      if (total > MAX_LINES && kept.length > 0) break;
      kept.push(a);
    }
    localStorage.setItem(HISTORY_KEY, JSON.stringify(kept));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Storage full or blocked: the change itself still saved, only the log entry is lost
  }
}

/** Storage full: keeps only the newer half of the change history to make room. */
export function trimHistoryForSpace(): boolean {
  try {
    const log = readHistory();
    if (log.length === 0) return false;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(log.slice(0, Math.floor(log.length / 2))));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // ignore
  }
}

/** The log, newest first; re-reads when a change is recorded. */
export function useHistory(): ChangeAction[] {
  const [log, setLog] = useState<ChangeAction[]>(() => readHistory());
  useEffect(() => {
    const reload = () => setLog(readHistory());
    window.addEventListener(EVENT, reload);
    return () => window.removeEventListener(EVENT, reload);
  }, []);
  return log;
}
