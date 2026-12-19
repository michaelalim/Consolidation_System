import React from 'react';
import { AlertTriangle, CheckCircle2, CircleDot } from 'lucide-react';
import { useSaveStatus } from '../utils/saveStatus';

const UNSAVED_LABELS: Record<string, (n: number) => string> = {
  'type-amounts': (n) => `${n} typed change${n === 1 ? '' : 's'} not saved yet`,
  upload: () => 'Uploaded file not saved yet',
};

/** Always-visible note in the top bar: whether everything is saved, and when. */
export const SaveStatusNote: React.FC = () => {
  const { lastSaved, failed, unsaved } = useSaveStatus();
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
