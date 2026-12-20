import React from 'react';
import { CheckCircle2, Download, Loader2, RefreshCw } from 'lucide-react';
import { APP_BUILD_TIME, APP_VERSION, DOWNLOAD_PAGE_URL, useUpdateCheck } from '../hooks/useUpdateCheck';
import { IS_FUNDS_APP } from '../appVariant';

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';

/** Settings → "Check for updates": tells whether the download page has a newer installer. */
export const UpdateCheckCard: React.FC = () => {
  const { result, checking, error, check } = useUpdateCheck(false);
  const available = result?.status === 'available';

  return (
    <section
      aria-label="Check for updates"
      className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
        available
          ? 'border-amber-400 dark:border-amber-600 bg-amber-50/80 dark:bg-amber-950/30'
          : 'border-th-border bg-th-subtle/60'
      }`}
    >
      <div className="min-w-0">
        <div className="text-base font-bold text-th-text flex items-center gap-2">
          {available ? (
            <Download className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : result?.status === 'current' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <RefreshCw className="w-5 h-5 shrink-0 text-th-accent-text" />
          )}
          {checking
            ? 'Checking for updates…'
            : available
            ? 'A new version is available'
            : result?.status === 'current'
            ? 'You have the latest version'
            : 'Updates'}
        </div>
        <div className="text-sm text-th-muted mt-0.5">
          {error
            ? error
            : available
            ? `Published ${formatDate(result!.latestPublishedAt)}. Download it and install it over this one. Your saved data stays.`
            : result?.latestPublishedAt
            ? `Newest installer on the download page: ${formatDate(result.latestPublishedAt)}.`
            : 'Checks the download page for a newer installer.'}
          {APP_BUILD_TIME && !available && (
            <>
              {' '}
              {/* Version number: Region VI app only for now */}
              {!IS_FUNDS_APP && APP_VERSION ? `This copy is version ${APP_VERSION}, made` : 'This copy was made'}{' '}
              {formatDate(APP_BUILD_TIME)}.
            </>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {(available || error) && (
          <a
            href={DOWNLOAD_PAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover"
          >
            <Download className="w-4 h-4" />
            {available ? 'Download update' : 'Open download page'}
          </a>
        )}
        <button
          type="button"
          onClick={() => void check()}
          disabled={checking}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text hover:bg-th-subtle-hover disabled:opacity-60 cursor-pointer"
        >
          {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {result ? 'Check again' : 'Check for updates'}
        </button>
      </div>
    </section>
  );
};
