import React, { useEffect, useState } from 'react';
import { AlertTriangle, DatabaseBackup } from 'lucide-react';
import { useSaveStatus } from '../utils/saveStatus';
import { downloadBackup } from '../utils/backup';

/**
 * Region VI app: when amounts could not be saved on this computer (usually because its storage is
 * full), a big window says so and offers a backup file that holds the newest amounts.
 */
export const SaveFailedWindow: React.FC<{ latest: () => Record<string, string> }> = ({ latest }) => {
  const { failed } = useSaveStatus();
  const [closed, setClosed] = useState(false);
  // A new failure after the window was closed shows it again
  useEffect(() => {
    if (!failed) setClosed(false);
  }, [failed]);
  if (!failed || closed) return null;
  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 anim-overlay">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="save-failed-title"
        className="w-full max-w-lg rounded-2xl border-4 border-red-600 bg-th-surface shadow-2xl p-6 anim-pop"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-8 h-8 text-red-600 shrink-0" />
          <div className="min-w-0">
            <h2 id="save-failed-title" className="text-xl font-bold text-red-700 dark:text-red-400">
              Your amounts are not saved
            </h2>
            <p className="text-base text-th-text mt-2">
              This computer could not keep your latest changes, usually because the app&apos;s storage is full. Back up
              now: the backup file holds your newest amounts, so nothing is lost.
            </p>
            <p className="text-sm text-th-muted mt-2">
              Then ask for help to free up space (for example, clear the change history in Settings).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={() => setClosed(true)}
            className="min-h-[44px] px-4 rounded-lg border border-th-border-strong bg-th-surface hover:bg-th-subtle-hover text-base font-bold text-th-text cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => downloadBackup(latest())}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-base font-bold cursor-pointer"
          >
            <DatabaseBackup className="w-5 h-5" /> Back up now
          </button>
        </div>
      </div>
    </div>
  );
};
