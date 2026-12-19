import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { DOWNLOAD_PAGE_URL, IS_DESKTOP_APP, useUpdateCheck } from '../hooks/useUpdateCheck';

const DISMISS_KEY = 'deped_ro6_update_notice_dismissed_v1';

const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISS_KEY) || '';
  } catch {
    return '';
  }
};

/**
 * Desktop app only: a slim bar at the top when a newer installer is on the download page.
 * "Later" hides it until the next new version comes out.
 */
export const UpdateNotice: React.FC = () => {
  const { result } = useUpdateCheck(false);
  const [dismissed, setDismissed] = useState(readDismissed);
  if (!IS_DESKTOP_APP || result?.status !== 'available') return null;
  const versionKey = result.latestPublishedAt || 'new';
  if (dismissed === versionKey) return null;

  const later = () => {
    try {
      localStorage.setItem(DISMISS_KEY, versionKey);
    } catch {
      /* ignore */
    }
    setDismissed(versionKey);
  };
  const published = result.latestPublishedAt
    ? new Date(result.latestPublishedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : '';

  return (
    <div role="status" className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-300 dark:border-amber-800 px-4 sm:px-6 lg:px-8 py-2.5 no-print">
      <div className="max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm text-th-text min-w-0">
          <Download className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>A new version of the app is available</strong>
            {published && <> (published {published})</>}. Download it and install it over this one. Your saved data
            stays.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={DOWNLOAD_PAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover"
          >
            <Download className="w-4 h-4" /> Download update
          </a>
          <button
            type="button"
            onClick={later}
            className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text hover:bg-th-subtle-hover cursor-pointer"
          >
            <X className="w-4 h-4" /> Later
          </button>
        </div>
      </div>
    </div>
  );
};
