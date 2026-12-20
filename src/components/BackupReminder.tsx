import React, { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, X } from 'lucide-react';
import {
  BACKUP_CHANGED_EVENT,
  downloadBackup,
  getLastBackup,
  hasSavedAmounts,
  recordBackupMade,
} from '../utils/backup';
import { desktopBridge } from '../utils/desktopBridge';
import { IS_FUNDS_APP } from '../appVariant';

const SNOOZE_KEY = 'deped_ro6_backup_reminder_snooze_v1';
const DAY_MS = 24 * 60 * 60 * 1000;
/** Ask for a backup when the last one is older than this. */
const REMIND_AFTER_DAYS = 7;
/** "Later" hides the reminder for this long. */
const SNOOZE_DAYS = 3;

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

/**
 * A small card at the bottom left asking for a backup when there are saved amounts and
 * none was made in the last week. The desktop app backs up by itself, so there it only
 * shows if those automatic backups stopped working. Also records each automatic backup.
 */
export const BackupReminder: React.FC = () => {
  const [state, setState] = useState(shouldRemind);
  const refresh = useCallback(() => setState(shouldRemind()), []);

  useEffect(() => {
    const bridge = desktopBridge();
    const stopListening = bridge?.onAutoBackupSaved?.((info) =>
      recordBackupMade({ at: info.at, kind: 'auto', path: info.path })
    );
    window.addEventListener(BACKUP_CHANGED_EVENT, refresh);
    const t = window.setInterval(refresh, 10 * 60 * 1000);
    return () => {
      stopListening?.();
      window.removeEventListener(BACKUP_CHANGED_EVENT, refresh);
      window.clearInterval(t);
    };
  }, [refresh]);

  // Region VI: the Saved badge in the top bar tells about backups instead of this card.
  if (!state.show || !IS_FUNDS_APP) return null;

  const later = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * DAY_MS));
    } catch {
      /* ignore */
    }
    refresh();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed z-[45] bottom-4 left-4 right-4 sm:right-auto sm:w-[460px] anim-slide-in-right"
    >
      <div className="flex items-start gap-3 rounded-xl border-2 border-amber-500/70 bg-th-surface shadow-2xl px-4 py-3">
        <DatabaseBackup className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold text-th-text">Time to back up your data</div>
          <div className="text-sm text-th-muted mt-0.5">
            Your amounts are saved only on this computer. Last backup:{' '}
            <span className="font-semibold text-th-text">{state.lastAt ? describeAge(state.lastAt) : 'never'}</span>.
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <button
              type="button"
              onClick={() => downloadBackup()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover cursor-pointer"
            >
              <DatabaseBackup className="w-4 h-4" /> Back up now
            </button>
            <button
              type="button"
              onClick={later}
              className="inline-flex items-center min-h-[36px] px-3 rounded-lg border border-th-border-strong bg-th-surface hover:bg-th-subtle-hover text-sm font-bold text-th-text cursor-pointer"
            >
              Remind me later
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={later}
          aria-label="Close"
          className="p-1.5 -mr-1 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle-hover cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
