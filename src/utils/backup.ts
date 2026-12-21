import { INITIAL_DIVISIONS } from '../data/defaultDivisions';
/**
 * Back up / Restore / starting data.
 *
 * Everything the app keeps on a computer lives in browser storage under keys that start
 * with "deped_ro6_". A backup is one JSON file holding those values (except personal
 * display preferences), so it can be restored on any computer, merged office by office,
 * or committed to the project as data/starting-data.json so new installs start with it.
 */

import { diffStores, recordHistory, HISTORY_KEY } from './changeHistory';
import { LINE_NOTES_KEY } from './lineNotes';
import { IS_FUNDS_APP } from '../appVariant';
import { announceDownload } from '../components/DownloadNotice';
import type { FinancialDataStore } from '../types/fs';

const PREFIX = 'deped_ro6_';
// Each app writes and reads only its own backups (see src/appVariant.ts).
const REGION_BACKUP_ID = 'deped-ro6-financial-statements';
const FUNDS_BACKUP_ID = 'deped-ro6-fund-statements';
export const BACKUP_APP_ID: string = IS_FUNDS_APP ? FUNDS_BACKUP_ID : REGION_BACKUP_ID;

/** Personal screen preferences: never backed up, never overwritten by a restore. */
const PERSONAL_KEYS = new Set([
  'deped_ro6_theme_mode_v4',
  'deped_ro6_text_scale_v1',
  'deped_ro6_easy_view_v1', // Easy view (removed); kept so old backups don't bring it back
  'deped_ro6_row_guides_v1',
  'deped_ro6_report_last_seen_v1',
  'deped_ro6_recently_opened_v1',
  'deped_ro6_fs_view_text_size_v1',
  'deped_ro6_upload_review_text_size_v1',
  'deped_ro6_color_theme_v2',
  'deped_ro6_contrast_accent_v1',
  'deped_ro6_selected_year_v1',
  'deped_ro6_selected_division_v1',
  'deped_ro6_second_nav_height_v1',
  'deped_ro6_live_edit_window_mode_v1',
  'deped_ro6_live_edit_side_width_v3',
  'deped_ro6_live_edit_font_size_v2',
  'deped_ro6_live_edit_floating_rect_v1',
  'deped_ro6_update_check_v1',
  'deped_ro6_feedback_log_v1',
  'deped_ro6_collapsed_subaccounts_v1',
  'deped_ro6_starting_data_applied_v1',
  'deped_ro6_tour_done_v1',
  'deped_ro6_last_backup_v1',
  'deped_ro6_last_file_backup_v1',
  'deped_ro6_official_locks_applied_v1',
  'deped_ro6_backup_reminder_snooze_v1',
  'deped_ro6_update_notice_dismissed_v1',
]);

/** When this computer last saved a backup (a file, or the desktop app's automatic one). */
const KEY_LAST_BACKUP = 'deped_ro6_last_backup_v1';
export const BACKUP_CHANGED_EVENT = 'deped-ro6:backup-changed';

export interface LastBackupInfo {
  at: string;
  kind: 'file' | 'auto';
  path?: string;
}

export function getLastBackup(): LastBackupInfo | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY_LAST_BACKUP) || 'null');
    return v && typeof v.at === 'string' ? (v as LastBackupInfo) : null;
  } catch {
    return null;
  }
}

export function recordBackupMade(info: LastBackupInfo) {
  try {
    localStorage.setItem(KEY_LAST_BACKUP, JSON.stringify(info));
  } catch {
    /* storage full or blocked: the reminder simply shows again */
  }
  window.dispatchEvent(new Event(BACKUP_CHANGED_EVENT));
}

/** True once any amount has been saved on this computer. */
export function hasSavedAmounts(): boolean {
  try {
    const store = JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}') as Record<
      string,
      Record<string, Record<string, unknown>>
    >;
    return Object.values(store || {}).some((offices) =>
      Object.values(offices || {}).some((vals) => vals && Object.keys(vals).length > 0)
    );
  } catch {
    return false;
  }
}

/** When a backup FILE was last saved (Back up data, or "Back up now" on closing the desktop app). */
const KEY_LAST_FILE_BACKUP = 'deped_ro6_last_file_backup_v1';

function recordFileBackup(at: string) {
  try {
    localStorage.setItem(KEY_LAST_FILE_BACKUP, at);
  } catch {
    /* not important */
  }
}

/** Amounts changed since the last backup file (from the change history). */
function changesSinceFileBackup(): { changes: number; lastFileBackup: string | null } {
  let lastFileBackup: string | null = null;
  try {
    lastFileBackup = localStorage.getItem(KEY_LAST_FILE_BACKUP);
  } catch {
    /* ignore */
  }
  let changes = 0;
  try {
    const log = JSON.parse(localStorage.getItem('deped_ro6_change_log_v1') || '[]') as { t: string; lines: unknown[] }[];
    (Array.isArray(log) ? log : []).forEach((a) => {
      if (!lastFileBackup || a.t > lastFileBackup) changes += Array.isArray(a.lines) ? a.lines.length : 0;
    });
  } catch {
    /* ignore */
  }
  return { changes, lastFileBackup };
}

/** Lets the desktop app build the same backup file for its automatic backups. */
export function installDesktopBackupHook() {
  const w = window as unknown as {
    __depedCreateBackup?: () => string;
    __depedClosePrompt?: () => string;
    __depedFileBackupSaved?: (at: string) => void;
  };
  w.__depedCreateBackup = () => JSON.stringify({ ...createBackup(), hasAmounts: hasSavedAmounts() });
  // Region VI desktop app: on closing, ask "Back up before closing?" when amounts changed
  // since the last backup file.
  {
    w.__depedClosePrompt = () => {
      const { changes, lastFileBackup } = changesSinceFileBackup();
      return JSON.stringify({ ask: hasSavedAmounts() && changes > 0, changes, lastFileBackup });
    };
    w.__depedFileBackupSaved = (at: string) => {
      recordFileBackup(at);
      recordBackupMade({ at, kind: 'file' });
    };
  }
}

const KEY_DATA = 'deped_ro6_fs_data_v1';
const KEY_AGGREGATION = 'deped_ro6_aggregation_metadata_v1';
const KEY_DIVISIONS = 'deped_ro6_divisions_v1';
const KEY_LINE_ITEMS = 'deped_ro6_line_items_v1';
const KEY_SCBAA_NOTES = 'deped_ro6_scbaa_notes_v1';
const KEY_ADDED_YEARS = 'deped_ro6_added_years_v1';
/** Without this marker the app clears saved amounts on start (an old clean-up step). */
const KEY_DATA_KEEP_MARKER = 'deped_ro6_default_data_removed_v1';
const KEY_STARTING_APPLIED = 'deped_ro6_starting_data_applied_v1';
/** Notes shared by all offices: merged by adding entries that are missing. */
const OFFICIAL_ORDER = INITIAL_DIVISIONS.map((d) => d.id);
const SHARED_NOTE_KEYS = ['deped_ro6_condensed_notes_v1', 'deped_ro6_scbaa_consolidated_notes_v1'];
const isAliasKey = (k: string) => k.startsWith(PREFIX) && k.endsWith('_excel_aliases_v1');

export interface AppBackup {
  app: string;
  version: 1;
  createdAt: string;
  /** Raw stored values, exactly as the app keeps them. */
  data: Record<string, string>;
}

export interface BackupOfficeSummary {
  id: string;
  name: string;
  years: string[];
  amounts: number;
}

type Store = Record<string, Record<string, Record<string, unknown>>>;

function readJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}

function allAppKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) keys.push(k);
  }
  return keys;
}

/** Everything worth keeping, as one object. */
export function createBackup(latest: Record<string, string> = {}): AppBackup {
  const data: Record<string, string> = {};
  allAppKeys()
    .filter((k) => !PERSONAL_KEYS.has(k))
    .forEach((k) => {
      const v = localStorage.getItem(k);
      if (v !== null) data[k] = v;
    });
  // Data that could not be stored on this computer (storage full) still goes into the file
  Object.assign(data, latest);
  return { app: BACKUP_APP_ID, version: 1, createdAt: new Date().toISOString(), data };
}

/** Saves a backup file to the computer (Downloads folder, or a save box in the desktop app). */
export function downloadBackup(latest?: Record<string, string>): string {
  const backup = createBackup(latest);
  const name = `${IS_FUNDS_APP ? 'deped-funds-backup' : 'deped-backup'}-${backup.createdAt.slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  announceDownload(name);
  recordBackupMade({ at: backup.createdAt, kind: 'file' });
  recordFileBackup(backup.createdAt);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return name;
}

/** Reads a backup file; throws a plain-language error when it isn't one. */
export function parseBackup(text: string): AppBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('This file is not a backup from this app.');
  }
  const b = parsed as Partial<AppBackup>;
  if (b && (b.app === REGION_BACKUP_ID || b.app === FUNDS_BACKUP_ID) && b.app !== BACKUP_APP_ID) {
    throw new Error(
      b.app === FUNDS_BACKUP_ID
        ? 'This backup is from the Regional Office (RO) Consolidation App. Open it there instead.'
        : 'This backup is from the Regional Consolidation App. Open it there instead.'
    );
  }
  if (!b || b.app !== BACKUP_APP_ID || !b.data || typeof b.data !== 'object') {
    throw new Error('This file is not a backup from this app.');
  }
  return b as AppBackup;
}

/** Which offices have amounts in the backup, and for which years. */
export function summarizeBackup(backup: AppBackup): BackupOfficeSummary[] {
  const store = readJson<Store>(backup.data[KEY_DATA], {});
  const divisions = readJson<{ id: string; name: string }[]>(backup.data[KEY_DIVISIONS], []);
  const localDivisions = readJson<{ id: string; name: string }[]>(localStorage.getItem(KEY_DIVISIONS), []);
  const nameOf = (id: string) =>
    divisions.find((d) => d.id === id)?.name || localDivisions.find((d) => d.id === id)?.name || id;
  const byOffice = new Map<string, BackupOfficeSummary>();
  Object.entries(store).forEach(([year, perOffice]) => {
    Object.entries(perOffice || {}).forEach(([officeId, amounts]) => {
      const count = Object.values(amounts || {}).filter((v) => typeof v === 'number' && v !== 0).length;
      if (count === 0) return;
      const s = byOffice.get(officeId) || { id: officeId, name: nameOf(officeId), years: [], amounts: 0 };
      s.years.push(year);
      s.amounts += count;
      byOffice.set(officeId, s);
    });
  });
  return Array.from(byOffice.values())
    .map((s) => ({ ...s, years: s.years.sort() }))
    .sort((a, b) => {
      // Same order as the office list (built-in offices in the official order)
      const rank = (id: string) => {
        const i = OFFICIAL_ORDER.indexOf(id);
        return i < 0 ? OFFICIAL_ORDER.length : i;
      };
      return rank(a.id) - rank(b.id) || a.name.localeCompare(b.name);
    });
}

/** Number of remembered Excel matches in the backup. */
export function countRememberedMatches(backup: AppBackup): number {
  return Object.keys(backup.data)
    .filter(isAliasKey)
    .reduce((n, k) => n + Object.keys(readJson<Record<string, string>>(backup.data[k], {})).length, 0);
}

/** Adds remembered matches that this computer doesn't have yet (this computer's own choices win). */
function mergeAliases(from: Record<string, string>): number {
  let added = 0;
  Object.keys(from)
    .filter(isAliasKey)
    .forEach((k) => {
      const incoming = readJson<Record<string, string>>(from[k], {});
      const local = readJson<Record<string, string>>(localStorage.getItem(k), {});
      let changed = false;
      Object.entries(incoming).forEach(([name, itemId]) => {
        if (!(name in local)) {
          local[name] = itemId;
          added++;
          changed = true;
        }
      });
      if (changed) localStorage.setItem(k, JSON.stringify(local));
    });
  return added;
}

/** Replaces the chosen offices' amounts (and their notes) with the backup's, keeping every other office. */
function mergeOfficeStore(key: string, backup: AppBackup, officeIds: Set<string>) {
  const incoming = readJson<Store>(backup.data[key], {});
  const local = readJson<Store>(localStorage.getItem(key), {});
  Object.entries(incoming).forEach(([year, perOffice]) => {
    Object.entries(perOffice || {}).forEach(([officeId, values]) => {
      if (!officeIds.has(officeId)) return;
      local[year] = local[year] || {};
      local[year][officeId] = values as Record<string, unknown>;
    });
  });
  localStorage.setItem(key, JSON.stringify(local));
}

/** Adds list entries (offices, accounts) the backup has and this computer lacks. */
function mergeById(key: string, backup: AppBackup) {
  const incoming = readJson<{ id: string }[]>(backup.data[key], []);
  if (!Array.isArray(incoming) || incoming.length === 0) return;
  const raw = localStorage.getItem(key);
  if (!raw) {
    localStorage.setItem(key, backup.data[key]);
    return;
  }
  const local = readJson<{ id: string }[]>(raw, []);
  const have = new Set(local.map((x) => x.id));
  const added = incoming.filter((x) => x && !have.has(x.id));
  if (added.length > 0) localStorage.setItem(key, JSON.stringify([...local, ...added]));
}

function mergeSharedNotes(backup: AppBackup) {
  SHARED_NOTE_KEYS.forEach((k) => {
    const incoming = readJson<Record<string, unknown>>(backup.data[k], {});
    const local = readJson<Record<string, unknown>>(localStorage.getItem(k), {});
    let changed = false;
    Object.entries(incoming).forEach(([note, v]) => {
      if (!(note in local) || local[note] === '' || local[note] == null) {
        local[note] = v;
        changed = true;
      }
    });
    if (changed) localStorage.setItem(k, JSON.stringify(local));
  });
}

function mergeYears(backup: AppBackup) {
  const incoming = readJson<number[]>(backup.data[KEY_ADDED_YEARS], []);
  if (!Array.isArray(incoming) || incoming.length === 0) return;
  const local = readJson<number[]>(localStorage.getItem(KEY_ADDED_YEARS), []);
  localStorage.setItem(KEY_ADDED_YEARS, JSON.stringify(Array.from(new Set([...local, ...incoming])).sort()));
}

/**
 * "Add these offices": brings in the chosen offices' amounts, notes and adjustments,
 * plus any offices, accounts, years, shared notes and remembered matches this computer
 * doesn't have yet. Other offices are left exactly as they are.
 */
export function restoreAddOffices(backup: AppBackup, officeIds: string[]) {
  const before = readJson<FinancialDataStore>(localStorage.getItem(KEY_DATA), {});
  const ids = new Set(officeIds);
  mergeById(KEY_DIVISIONS, backup);
  mergeById(KEY_LINE_ITEMS, backup);
  mergeOfficeStore(KEY_DATA, backup, ids);
  mergeOfficeStore(KEY_AGGREGATION, backup, ids);
  mergeOfficeStore(KEY_SCBAA_NOTES, backup, ids);
  mergeSharedNotes(backup);
  mergeYears(backup);
  mergeAliases(backup.data);
  localStorage.setItem(KEY_DATA_KEEP_MARKER, 'true');
  recordHistory(
    'Added offices from a backup',
    diffStores(before, readJson<FinancialDataStore>(localStorage.getItem(KEY_DATA), {}))
  );
}

/** "Replace everything": this computer's data becomes exactly the backup's (screen preferences stay). */
export function restoreReplaceAll(backup: AppBackup, logIt = true) {
  const before = readJson<FinancialDataStore>(localStorage.getItem(KEY_DATA), {});
  // Region VI app: a backup from an older version has no notes or change history yet; keep this
  // computer's instead of wiping them. Official finished years locked here stay locked.
  const keepIfMissing = IS_FUNDS_APP ? [] : [LINE_NOTES_KEY, HISTORY_KEY];
  const kept = keepIfMissing
    .filter((k) => typeof backup.data[k] !== 'string')
    .map((k) => [k, localStorage.getItem(k)] as const);
  const lockedBefore = readJson<string[]>(localStorage.getItem(KEY_LOCKED_YEARS), []);
  allAppKeys()
    .filter((k) => !PERSONAL_KEYS.has(k))
    .forEach((k) => localStorage.removeItem(k));
  Object.entries(backup.data).forEach(([k, v]) => {
    if (k.startsWith(PREFIX) && !PERSONAL_KEYS.has(k) && typeof v === 'string') localStorage.setItem(k, v);
  });
  localStorage.setItem(KEY_DATA_KEEP_MARKER, 'true');
  if (!IS_FUNDS_APP) {
    kept.forEach(([k, v]) => {
      if (v !== null) localStorage.setItem(k, v);
    });
    const official = new Set(readJson<string[]>(OFFICIAL_DATA?.data[KEY_LOCKED_YEARS], []).map(String));
    const stayLocked = (Array.isArray(lockedBefore) ? lockedBefore : []).map(String).filter((y) => official.has(y));
    if (stayLocked.length > 0) {
      const mine = readJson<string[]>(localStorage.getItem(KEY_LOCKED_YEARS), []);
      const next = Array.from(new Set([...(Array.isArray(mine) ? mine : []).map(String), ...stayLocked])).sort();
      localStorage.setItem(KEY_LOCKED_YEARS, JSON.stringify(next));
    }
  }
  if (logIt) {
    recordHistory(
      'Replaced everything from a backup',
      diffStores(before, readJson<FinancialDataStore>(localStorage.getItem(KEY_DATA), {}))
    );
  }
}

/* ------------------------------------------------------------------ */
/* Official data that ships with the app (data/starting-data.json)      */
/* ------------------------------------------------------------------ */

// Region app: data/starting-data.json. Funds app: data/starting-data-funds.json.
const bundled = import.meta.glob(['../../data/starting-data.json', '../../data/starting-data-funds.json'], {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

/** The official data committed to the project, if any. */
export const OFFICIAL_DATA: AppBackup | null = (() => {
  const raw = bundled[IS_FUNDS_APP ? '../../data/starting-data-funds.json' : '../../data/starting-data.json'];
  if (!raw) return null;
  try {
    return parseBackup(JSON.stringify(raw));
  } catch {
    return null;
  }
})();

/**
 * Years locked (finished) in the official data are locked on computers that already have data
 * too, once per official data file: unlocking one in Settings → Finished years stays unlocked.
 */
const KEY_LOCKED_YEARS = 'deped_ro6_locked_years_v1';
const KEY_OFFICIAL_LOCKS_APPLIED = 'deped_ro6_official_locks_applied_v1';
function applyOfficialLocks(official: Record<string, string>) {
  const officialYears = readJson<string[]>(official[KEY_LOCKED_YEARS], []);
  if (!Array.isArray(officialYears) || officialYears.length === 0) return;
  const stamp = `${OFFICIAL_DATA?.createdAt}|${officialYears.join(',')}`;
  if (localStorage.getItem(KEY_OFFICIAL_LOCKS_APPLIED) === stamp) return;
  const mine = readJson<string[]>(localStorage.getItem(KEY_LOCKED_YEARS), []);
  const next = Array.from(new Set([...(Array.isArray(mine) ? mine : []), ...officialYears].map(String))).sort();
  localStorage.setItem(KEY_LOCKED_YEARS, JSON.stringify(next));
  localStorage.setItem(KEY_OFFICIAL_LOCKS_APPLIED, stamp);
}

/**
 * Runs once when the app starts, before anything is read:
 * - a brand-new install (nothing saved yet) starts with the official data;
 * - every copy picks up the official remembered Excel matches it doesn't have yet.
 */
export function applyStartingData() {
  if (!OFFICIAL_DATA) return;
  try {
    const isFreshInstall =
      !localStorage.getItem(KEY_DATA) && !localStorage.getItem(KEY_LINE_ITEMS) && !localStorage.getItem(KEY_DIVISIONS);
    if (isFreshInstall) {
      restoreReplaceAll(OFFICIAL_DATA, false);
      localStorage.setItem(KEY_STARTING_APPLIED, OFFICIAL_DATA.createdAt);
      applyOfficialLocks(OFFICIAL_DATA.data);
    } else {
      mergeAliases(OFFICIAL_DATA.data);
      applyOfficialLocks(OFFICIAL_DATA.data);
    }
  } catch {
    // Storage can be blocked; the app still opens, just without the official data
  }
}
