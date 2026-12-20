import { useEffect, useState } from 'react';
import { IS_FUNDS_APP } from '../appVariant';

/**
 * Text size for the statement paper only, separate from the app-wide text size in the left
 * menu. The statement views and the uploaded-workbook review each remember their own choice.
 * It changes the screen only; printouts and Excel files are not affected.
 */
export type StatementTextSizeView = 'fs_view' | 'upload_review';

const STORAGE_KEYS: Record<StatementTextSizeView, string> = {
  fs_view: 'deped_ro6_fs_view_text_size_v1',
  upload_review: 'deped_ro6_upload_review_text_size_v1',
};

const OPTIONS: { zoom: number; label: string; title: string }[] = [
  { zoom: 0.85, label: 'A-', title: 'Smaller statement text' },
  { zoom: 1, label: 'A', title: 'Standard statement text' },
  { zoom: 1.15, label: 'A+', title: 'Larger statement text' },
  { zoom: 1.3, label: 'A++', title: 'Extra large statement text' },
];

const EVENT = 'deped-statement-text-size';

function read(view: StatementTextSizeView): number {
  // Region VI: one text size for everything (the left menu), so statements use the standard size.
  if (!IS_FUNDS_APP) return 1;
  try {
    const n = Number(localStorage.getItem(STORAGE_KEYS[view]));
    if (OPTIONS.some((o) => o.zoom === n)) return n;
  } catch {
    // Storage blocked: use the standard size.
  }
  return 1;
}

/** The zoom factor for the statement paper in this view (1 = standard). */
export function useStatementTextSize(view: StatementTextSizeView): [number, (zoom: number) => void] {
  const [zoom, setZoomState] = useState(() => read(view));

  useEffect(() => {
    const sync = () => setZoomState(read(view));
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [view]);

  const setZoom = (next: number) => {
    try {
      localStorage.setItem(STORAGE_KEYS[view], String(next));
    } catch {
      // Not saved; still applies for now.
    }
    setZoomState(next);
    window.dispatchEvent(new Event(EVENT));
  };

  return [zoom, setZoom];
}

export function StatementTextSizeControl({ view }: { view: StatementTextSizeView }) {
  const [zoom, setZoom] = useStatementTextSize(view);
  if (!IS_FUNDS_APP) return null;
  return (
    <div
      role="group"
      aria-label="Statement text size"
      title="Text size of the statement only (does not change printouts)"
      className="no-print inline-flex items-center gap-1.5 shrink-0"
    >
      <span className="text-xs font-bold text-th-muted whitespace-nowrap">Statement text</span>
      <div className="inline-flex rounded-lg border border-th-border-strong overflow-hidden">
        {OPTIONS.map((o, i) => {
          const active = zoom === o.zoom;
          return (
            <button
              key={o.label}
              type="button"
              onClick={() => setZoom(o.zoom)}
              title={o.title}
              aria-pressed={active}
              className={`min-h-[40px] min-w-[40px] px-2 text-sm font-bold transition-colors cursor-pointer ${
                i > 0 ? 'border-l border-th-border-strong' : ''
              } ${active ? 'bg-th-accent text-th-accent-fg' : 'bg-th-surface text-th-text hover:bg-th-subtle'}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
