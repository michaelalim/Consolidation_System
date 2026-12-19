import React from 'react';
import { FileSpreadsheet } from 'lucide-react';

/** A friendly "nothing here yet" card with one clear next step. */
export const EmptyState: React.FC<{ title: string; body: string; actionLabel?: string; onAction?: () => void }> = ({
  title,
  body,
  actionLabel,
  onAction,
}) => (
  <div className="no-print rounded-2xl border-2 border-dashed border-th-border-strong bg-th-subtle/50 px-6 py-8 text-center">
    <div className="w-14 h-14 rounded-2xl bg-th-accent/15 text-th-accent-text flex items-center justify-center mx-auto mb-3">
      <FileSpreadsheet className="w-7 h-7" />
    </div>
    <div className="text-lg font-bold text-th-text">{title}</div>
    <p className="text-base text-th-muted mt-1 max-w-xl mx-auto">{body}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center min-h-[44px] px-5 rounded-lg bg-th-accent text-th-accent-fg text-base font-bold hover:bg-th-accent-hover cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
