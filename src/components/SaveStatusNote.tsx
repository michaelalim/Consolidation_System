import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, CircleDot, DatabaseBackup } from 'lucide-react';
import { useSaveStatus } from '../utils/saveStatus';
import { IS_FUNDS_APP } from '../appVariant';
import { BACKUP_CHANGED_EVENT, downloadBackup, getLastBackup } from '../utils/backup';
import { describeAge, shouldRemind } from './BackupReminder';

/** Region VI: when the last backup was made, and whether one is due. */
function useBackupState() {
  const read = () => ({ due: shouldRemind().show, lastAt: getLastBackup()?.at ?? null });
  const [state, setState] = useState(read);
  useEffect(() => {
    if (IS_FUNDS_APP) return;
    const refresh = () => setState(read());
    window.addEventListener(BACKUP_CHANGED_EVENT, refresh);
    const t = window.setInterval(refresh, 10 * 60 * 1000);
    return () => {
      window.removeEventListener(BACKUP_CHANGED_EVENT, refresh);
      window.clearInterval(t);
    };
  }, []);
  return state;
}

const UNSAVED_LABELS: Record<string, (n: number) => string> = {
  'type-amounts': (n) => `${n} typed change${n === 1 ? '' : 's'} not saved yet`,
  upload: () => 'Uploaded file not saved yet',
};

/** Always-visible note in the top bar: whether everything is saved, and when. */
export const SaveStatusNote: React.FC = () => {
  const { lastSaved, failed, unsaved } = useSaveStatus();
  const backup = useBackupState();
  const open = Object.entries(unsaved);

  let tone: 'ok' | 'pending' | 'error' = 'ok';
  let text = 'Saved';
  if (failed) {
    tone = 'error';
    text = 'Could not save. Back up your data now.';
  } else if (open.length > 0) {
    tone = 'pending';
    const [source, n] = open[0];
    text = (UNSAVED_LABELS[source] || (() => 'Not saved yet'))(n);
  } else if (lastSaved) {
    text = `Saved · ${lastSaved.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}`;
  }

  const styles = {
    ok: 'text-emerald-800 dark:text-emerald-300 border-emerald-300/70 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40',
    pending: 'text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50',
    error: 'text-red-800 dark:text-red-200 border-red-400 dark:border-red-700 bg-red-50 dark:bg-red-950/50',
  }[tone];
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'pending' ? CircleDot : AlertTriangle;

  if (!IS_FUNDS_APP && tone === 'ok') {
    if (backup.due) {
      return (
        <button
          type="button"
          onClick={() => downloadBackup()}
          data-save-status="backup-due"
          title={`Your amounts are saved on this computer. Last backup: ${backup.lastAt ? describeAge(backup.lastAt) : 'never'}. Click to back up now.`}
          className={`min-h-[42px] px-3 rounded-lg border inline-flex items-center gap-2 text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer hover:brightness-95 ${
            'text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50'
          }`}
        >
          <DatabaseBackup className="w-4 h-4 shrink-0" />
          <span>Saved · Backup due</span>
          <span className="ml-1 px-2 py-0.5 rounded-md bg-amber-600 text-white text-xs">Back up now</span>
        </button>
      );
    }
    if (backup.lastAt) text = `Saved · backed up ${describeAge(backup.lastAt)}`;
  }

  return (
    <span
      role="status"
      aria-live="polite"
      data-save-status={tone}
      title={tone === 'ok' ? 'Your amounts are saved on this computer' : text}
      className={`min-h-[42px] px-3 rounded-lg border inline-flex items-center gap-2 text-sm font-bold whitespace-nowrap shrink-0 ${styles}`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{text}</span>
    </span>
  );
};
