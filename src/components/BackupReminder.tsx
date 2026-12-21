import React, { useEffect } from 'react';
import {
  getLastBackup,
  hasSavedAmounts,
  recordBackupMade,
} from '../utils/backup';
import { desktopBridge } from '../utils/desktopBridge';

const SNOOZE_KEY = 'deped_ro6_backup_reminder_snooze_v1';
const DAY_MS = 24 * 60 * 60 * 1000;
/** Ask for a backup when the last one is older than this. */
const REMIND_AFTER_DAYS = 7;

export const describeAge = (iso: string): string => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
};

export const shouldRemind = (): { show: boolean; lastAt: string | null } => {
  const last = getLastBackup();
  if (!hasSavedAmounts()) return { show: false, lastAt: last?.at ?? null };
  let snoozedUntil = 0;
  try {
    snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY) || 0);
  } catch {
    /* ignore */
  }
  if (snoozedUntil > Date.now()) return { show: false, lastAt: last?.at ?? null };
  const old = !last || Date.now() - new Date(last.at).getTime() > REMIND_AFTER_DAYS * DAY_MS;
  return { show: old, lastAt: last?.at ?? null };
};

/** Records each automatic backup of the desktop app (the Saved badge shows when the last one was). */
export const BackupReminder: React.FC = () => {
  useEffect(() => {
    const stopListening = desktopBridge()?.onAutoBackupSaved?.((info) =>
      recordBackupMade({ at: info.at, kind: 'auto', path: info.path })
    );
    return () => stopListening?.();
  }, []);
  return null;
};
