import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
import { createPortal } from 'react-dom';
import { Check, DatabaseBackup, Download, FolderCog, FolderOpen, Landmark, Upload, X } from 'lucide-react';
import { desktopBridge } from '../utils/desktopBridge';
import { describeAge } from './BackupReminder';
import {
  AppBackup,
  BACKUP_CHANGED_EVENT,
  getLastBackup,
  OFFICIAL_DATA,
  countRememberedMatches,
  downloadBackup,
  parseBackup,
  restoreAddOffices,
  restoreReplaceAll,
  summarizeBackup,
} from '../utils/backup';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/**
 * Settings → "Your data": back up everything to one file, restore from a file
 * (add chosen offices, or replace everything), or load the official data that came
 * with this version of the app.
 */
export const DataBackupCard: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ backup: AppBackup; source: 'file' | 'official'; fileName?: string } | null>(
    null
  );

  const [lastBackup, setLastBackup] = useState(getLastBackup);
  const [autoFolder, setAutoFolder] = useState<string | null>(null);
  const [folderIsDefault, setFolderIsDefault] = useState(true);
  const bridge = desktopBridge();
  // Region VI desktop app: the backup folder can be changed (for example to a shared drive)
  const canChangeFolder = !IS_FUNDS_APP && Boolean(bridge?.chooseBackupFolder);
  const chooseFolder = async () => {
    const chosen = await bridge?.chooseBackupFolder?.().catch(() => null);
    if (!chosen) return;
    setAutoFolder(chosen);
    setFolderIsDefault(false);
    setError(null);
    setMessage(`Backups will now be saved in ${chosen}.`);
  };
  const useDefaultFolder = async () => {
    const folder = await bridge?.resetBackupFolder?.().catch(() => null);
    if (!folder) return;
    setAutoFolder(folder);
    setFolderIsDefault(true);
    setError(null);
    setMessage(`Backups will be saved in ${folder} again.`);
  };
  useEffect(() => {
    const onChange = () => setLastBackup(getLastBackup());
    window.addEventListener(BACKUP_CHANGED_EVENT, onChange);
    bridge?.backupFolderPath?.().then(setAutoFolder).catch(() => {});
    bridge?.backupFolderInfo?.().then((info) => setFolderIsDefault(info.isDefault)).catch(() => {});
    return () => window.removeEventListener(BACKUP_CHANGED_EVENT, onChange);
  }, [bridge]);

  const handleBackup = () => {
    const name = downloadBackup();
    setError(null);
    setMessage(`Saved ${name}. Keep it somewhere safe, such as Google Drive or a USB stick.`);
  };

  const handleFile = async (file: File) => {
    setMessage(null);
    try {
      const backup = parseBackup(await file.text());
      setError(null);
      setPending({ backup, source: 'file', fileName: file.name });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This file could not be read.');
    }
  };

  const btn =
    'inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg text-sm font-bold cursor-pointer transition-colors';

  return (
    <section aria-label="Your data" className="rounded-xl border border-th-border bg-th-subtle/60 px-4 py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base font-bold text-th-text flex items-center gap-2">
            <DatabaseBackup className="w-5 h-5 shrink-0 text-th-accent-text" />
            Your data
          </div>
          <div className="text-sm text-th-muted mt-0.5">
            Save everything (amounts, notes, {tw('offices')}, accounts and remembered Excel matches) to one file, or bring a
            file back in.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onClick={handleBackup} className={`${btn} bg-th-accent text-th-accent-fg hover:bg-th-accent-hover`}>
            <Download className="w-4 h-4" />
            Back up data
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`${btn} border border-th-border-strong bg-th-surface text-th-text hover:bg-th-subtle-hover`}
          >
            <FolderOpen className="w-4 h-4" />
            Restore from a file
          </button>
          {OFFICIAL_DATA && (
            <button
              type="button"
              onClick={() => {
                setMessage(null);
                setError(null);
                setPending({ backup: OFFICIAL_DATA!, source: 'official' });
              }}
              className={`${btn} border border-th-border-strong bg-th-surface text-th-text hover:bg-th-subtle-hover`}
              title={`Official data in this version, made ${formatDate(OFFICIAL_DATA.createdAt)}`}
            >
              <Landmark className="w-4 h-4" />
              Load official data
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleFile(f);
            }}
          />
        </div>
      </div>
      <div className="text-sm text-th-muted">
        Last backup:{' '}
        <span className="font-semibold text-th-text">
          {lastBackup
            ? `${formatDate(lastBackup.at)} (${describeAge(lastBackup.at)}${lastBackup.kind === 'auto' ? ', automatic' : ''})`
            : 'never'}
        </span>
      </div>
      {autoFolder && bridge?.openBackupFolder && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-th-muted">
          <span>
            <strong className="text-th-text">Automatic backups:</strong> this app saves one when it closes and every 30
            minutes, in <span className="font-semibold text-th-text break-all">{autoFolder}</span> (one file per day, the
            last 10 days kept). Use <strong>Restore from a file</strong> to bring one back.
          </span>
          <button
            type="button"
            onClick={() => bridge.openBackupFolder?.()}
            className={`${btn} border border-th-border-strong bg-th-surface text-th-text hover:bg-th-subtle-hover`}
          >
            <FolderOpen className="w-4 h-4" />
            Open backup folder
          </button>
          {canChangeFolder && (
            <>
              <button
                type="button"
                onClick={chooseFolder}
                className={`${btn} border border-th-border-strong bg-th-surface text-th-text hover:bg-th-subtle-hover`}
              >
                <FolderCog className="w-4 h-4" />
                Change backup folder
              </button>
              {!folderIsDefault && (
                <button
                  type="button"
                  onClick={useDefaultFolder}
                  className={`${btn} text-th-text underline underline-offset-2 hover:bg-th-subtle-hover`}
                >
                  Use the Documents folder again
                </button>
              )}
              <span className="basis-full">
                {folderIsDefault
                  ? 'You can choose another folder, such as a shared drive or a USB stick. Back up data saves its file there too.'
                  : 'Chosen folder. Back up data saves its file here too. If the folder cannot be reached, the usual place is used.'}
              </span>
            </>
          )}
        </div>
      )}
      {(message || error) && (
        <p className={`text-sm font-semibold ${error ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
          {error || message}
        </p>
      )}
      {pending && (
        <RestoreDialog
          backup={pending.backup}
          title={pending.source === 'official' ? 'Load the official data' : `Restore ${pending.fileName || 'backup'}`}
          onClose={() => setPending(null)}
        />
      )}
    </section>
  );
};

const RestoreDialog: React.FC<{ backup: AppBackup; title: string; onClose: () => void }> = ({ backup, title, onClose }) => {
  const offices = useMemo(() => summarizeBackup(backup), [backup]);
  const matches = useMemo(() => countRememberedMatches(backup), [backup]);
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(offices.map((o) => o.id)));
  const [saveFirst, setSaveFirst] = useState(true);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const finish = (apply: () => void) => {
    if (saveFirst) downloadBackup();
    apply();
    // Reload so every screen reads the restored data
    window.setTimeout(() => window.location.reload(), saveFirst ? 600 : 50);
  };

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs anim-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="anim-pop w-full max-w-xl max-h-[90vh] overflow-y-auto bg-th-surface border border-th-border-strong rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-th-text">{title}</h3>
            <p className="text-sm text-th-muted mt-0.5">
              Made {formatDate(backup.createdAt)} · {matches} remembered Excel match{matches === 1 ? '' : 'es'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {offices.length === 0 ? (
          <p className="text-base text-th-text">This backup has no amounts, only settings and remembered matches.</p>
        ) : (
          <div>
            <div className="text-sm font-bold text-th-text mb-1.5">{tw('Offices in this backup (tick the ones to bring in):')}</div>
            <ul className="rounded-xl border border-th-border divide-y divide-th-border">
              {offices.map((o) => (
                <li key={o.id}>
                  <label className="flex items-center gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-th-subtle">
                    <input
                      type="checkbox"
                      checked={chosen.has(o.id)}
                      onChange={() => toggle(o.id)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <span className="flex-1 min-w-0 text-base font-semibold text-th-text">{o.name}</span>
                    <span className="text-sm text-th-muted whitespace-nowrap">
                      FY {o.years.join(', ')} · {o.amounts.toLocaleString()} amounts
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <label className="flex items-start gap-2.5 text-sm text-th-text cursor-pointer">
          <input type="checkbox" checked={saveFirst} onChange={(e) => setSaveFirst(e.target.checked)} className="w-4 h-4 mt-0.5" />
          <span>
            <strong>Save a backup of my current data first</strong> (recommended, in case you want it back)
          </span>
        </label>

        <div className="rounded-xl bg-th-subtle border border-th-border p-3.5 space-y-2">
          <button
            type="button"
            disabled={offices.length > 0 && chosen.size === 0}
            onClick={() => finish(() => restoreAddOffices(backup, Array.from(chosen)))}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-th-accent text-th-accent-fg text-base font-bold hover:bg-th-accent-hover disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {offices.length === 0 ? 'Add the remembered matches' : tw(`Add the ${chosen.size} ticked office${chosen.size === 1 ? '' : 's'}`)}
          </button>
          <p className="text-sm text-th-muted">
            {tw("Replaces only the ticked offices' amounts with the ones in this backup. Every other office stays as it is.")}
            {tw("Remembered Excel matches, offices and accounts you don't have yet are added.")}
          </p>
        </div>

        <div className="rounded-xl border border-red-300 dark:border-red-800 p-3.5 space-y-2">
          {!confirmReplace ? (
            <button
              type="button"
              onClick={() => setConfirmReplace(true)}
              className="text-sm font-bold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
            >
              Or replace everything on this computer with this backup…
            </button>
          ) : (
            <>
              <p className="text-sm text-th-text">
                <strong>All data on this computer</strong> ({tw('every office')}, year, account, note and remembered match) will
                become exactly what is in this backup. Text size and light/dark mode stay as they are.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => finish(() => restoreReplaceAll(backup))}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-bold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Yes, replace everything
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReplace(false)}
                  className="min-h-[40px] px-4 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
