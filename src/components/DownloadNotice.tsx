import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, FolderOpen, FileSpreadsheet, X } from 'lucide-react';

/** Fired by the app right after it starts saving a file (Excel export, backup). */
export const DOWNLOAD_EVENT = 'deped-ro6:download';

export function announceDownload(fileName: string) {
  window.dispatchEvent(new CustomEvent(DOWNLOAD_EVENT, { detail: { name: fileName } }));
}

interface DesktopDownloadInfo {
  name: string;
  path: string;
  folder: string;
  state: 'completed' | 'cancelled' | 'interrupted';
}

interface DesktopBridge {
  onDownloadDone: (cb: (info: DesktopDownloadInfo) => void) => () => void;
  showInFolder: (path: string) => Promise<void>;
  openFile: (path: string) => Promise<void>;
}

const desktop = (): DesktopBridge | undefined => (window as unknown as { depedDesktop?: DesktopBridge }).depedDesktop;

type Notice =
  | { kind: 'done'; name: string; path?: string; folder?: string }
  | { kind: 'failed'; name: string };

const HIDE_AFTER_MS = 10000;

/**
 * A small card at the bottom right: "Saved <file>" and where it went.
 * In the desktop app it shows the exact folder with Show in folder / Open buttons;
 * in a browser it points to the browser's Downloads folder.
 */
export const DownloadNotice: React.FC = () => {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [hovered, setHovered] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const bridge = desktop();
    if (bridge) {
      // The desktop app knows the real save location once the file is written.
      return bridge.onDownloadDone((info) => {
        if (info.state === 'completed') setNotice({ kind: 'done', name: info.name, path: info.path, folder: info.folder });
        else if (info.state === 'interrupted') setNotice({ kind: 'failed', name: info.name });
        // 'cancelled' = the person closed the save box: say nothing.
      });
    }
    const onWeb = (e: Event) => {
      const name = (e as CustomEvent<{ name: string }>).detail?.name || 'File';
      setNotice({ kind: 'done', name });
    };
    window.addEventListener(DOWNLOAD_EVENT, onWeb);
    return () => window.removeEventListener(DOWNLOAD_EVENT, onWeb);
  }, []);

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (notice && !hovered) timer.current = window.setTimeout(() => setNotice(null), HIDE_AFTER_MS);
    return () => window.clearTimeout(timer.current);
  }, [notice, hovered]);

  if (!notice) return null;
  const bridge = desktop();
  const ok = notice.kind === 'done';

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="no-print fixed z-[70] bottom-4 right-4 left-4 sm:left-auto sm:w-[420px] anim-slide-in-right"
    >
      <div
        className={`flex items-start gap-3 rounded-xl border-2 bg-th-surface shadow-2xl px-4 py-3 ${
          ok ? 'border-emerald-500/60' : 'border-amber-500/70'
        }`}
      >
        {ok ? (
          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold text-th-text">{ok ? 'Download finished' : "Download didn't finish"}</div>
          <div className="text-sm text-th-text font-semibold truncate" title={notice.name}>
            {notice.name}
          </div>
          <div className="text-sm text-th-muted mt-0.5 break-words">
            {!ok
              ? 'Please try again.'
              : notice.folder
                ? (
                    <>
                      Saved in <span className="font-semibold text-th-text">{notice.folder}</span>
                    </>
                  )
                : "Saved in your browser's Downloads folder."}
          </div>
          {ok && bridge && notice.path && (
            <div className="flex flex-wrap gap-2 mt-2">
              <button
                type="button"
                onClick={() => bridge.openFile(notice.path!)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" /> Open
              </button>
              <button
                type="button"
                onClick={() => bridge.showInFolder(notice.path!)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-th-border-strong bg-th-surface hover:bg-th-subtle-hover text-sm font-bold text-th-text cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" /> Show in folder
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setNotice(null)}
          aria-label="Close"
          className="p-1.5 -mr-1 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle-hover cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
