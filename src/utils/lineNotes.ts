import { useEffect, useState } from 'react';

/**
 * Notes on one account of one report: for one office (or the consolidated report) and one
 * year. Shown on screen under the account; never printed or put in Excel. Saved on this
 * computer and included in backups.
 *
 * Stored as { [year]: { [scope]: { [lineItemId]: { text, updatedAt } } } }, where scope is
 * an office id or CONSOLIDATED_SCOPE.
 */
export const LINE_NOTES_KEY = 'deped_ro6_line_notes_v1';
export const CONSOLIDATED_SCOPE = '__consolidated__';
const EVENT = 'deped-ro6:line-notes-changed';

export interface LineNote {
  text: string;
  updatedAt: string;
  /** The account's name when the note was written, shown if the account is later removed. */
  account?: string;
}
type Store = Record<string, Record<string, Record<string, LineNote>>>;

function read(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(LINE_NOTES_KEY) || '{}');
    return v && typeof v === 'object' ? (v as Store) : {};
  } catch {
    return {};
  }
}

/** Saves a note; empty text removes it. */
export function saveLineNote(year: string, scope: string, lineItemId: string, text: string, account?: string) {
  const store = read();
  const trimmed = text.trim();
  const yearNotes = { ...(store[year] || {}) };
  const scopeNotes = { ...(yearNotes[scope] || {}) };
  if (trimmed) scopeNotes[lineItemId] = { text: trimmed, updatedAt: new Date().toISOString(), ...(account ? { account } : {}) };
  else delete scopeNotes[lineItemId];
  if (Object.keys(scopeNotes).length) yearNotes[scope] = scopeNotes;
  else delete yearNotes[scope];
  if (Object.keys(yearNotes).length) store[year] = yearNotes;
  else delete store[year];
  try {
    localStorage.setItem(LINE_NOTES_KEY, JSON.stringify(store));
  } catch {
    // Storage full or blocked: the note is not kept
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The notes of one report (an office or the consolidated report) for one year. */
export function useLineNotes(year: string, scope: string): Record<string, LineNote> {
  const [notes, setNotes] = useState(() => read()[year]?.[scope] || {});
  useEffect(() => {
    const sync = () => setNotes(read()[year]?.[scope] || {});
    sync();
    window.addEventListener(EVENT, sync);
    // A restored backup or another window changes storage
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [year, scope]);
  return notes;
}

/** Every note, for the Notes page. */
export function useAllLineNotes(): Store {
  const [all, setAll] = useState<Store>(read);
  useEffect(() => {
    const sync = () => setAll(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return all;
}
