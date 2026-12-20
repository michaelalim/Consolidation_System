import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search, Trash2, X } from 'lucide-react';
import { LineItemDefinition } from '../types/fs';
import { ExtractedPositionRow } from '../utils/excelImportPosition';
import { matchLineItemForgiving } from './SearchableLineItemSelect';

interface StatementAccountPickerProps {
  anchor: HTMLElement;
  currentItemId: string;
  lineItems: LineItemDefinition[];
  /** Lines of the uploaded file that are now under this account. */
  rows: ExtractedPositionRow[];
  /** Accounts that already have a line from the file. */
  usedItemIds: Set<string>;
  onPick: (rowId: string, lineItemId: string) => void;
  /** Leaves this line of the file out of the upload (shown only when given). */
  onRemove?: (rowId: string) => void;
  onClose: () => void;
}

const rowLabel = (r: ExtractedPositionRow): string =>
  r.rowId.startsWith('manual-row-')
    ? `${r.rawName || 'Typed line'} (added by hand)`
    : `${r.rawName || r.cleanedName} (row ${r.excelRowNumber})`;

/**
 * Browse the official accounts from a line on the statement.
 * Nothing changes until an account is picked.
 */
export const StatementAccountPicker: React.FC<StatementAccountPickerProps> = ({
  anchor,
  currentItemId,
  lineItems,
  rows,
  usedItemIds,
  onPick,
  onRemove,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [rowId, setRowId] = useState(rows[0].rowId);
  const [active, setActive] = useState(-1);
  const [box, setBox] = useState<React.CSSProperties | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const byKeyboard = useRef(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return lineItems;
    return lineItems
      .map((item) => ({ item, ...matchLineItemForgiving(item, q) }))
      .filter((m) => m.matched)
      .sort((a, b) => b.score - a.score || a.item.order - b.item.order)
      .map((m) => m.item);
  }, [lineItems, query]);

  // Start at the account this line is under now, so nearby accounts are in view
  useEffect(() => {
    byKeyboard.current = true;
    setActive(query.trim() ? 0 : Math.max(0, results.findIndex((i) => i.id === currentItemId)));
  }, [query, results, currentItemId]);

  useEffect(() => {
    if (!byKeyboard.current || !box) return;
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: query.trim() ? 'nearest' : 'center' });
  }, [active, box === null]);

  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - 16;
      const above = r.top - 16;
      const up = below < 320 && above > below;
      const width = Math.min(520, window.innerWidth - 24);
      setBox({
        position: 'fixed',
        left: Math.max(12, Math.min(r.left, window.innerWidth - width - 12)),
        width,
        maxHeight: Math.min(460, Math.max(220, up ? above : below)),
        ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      });
    };
    place();
    const outside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !anchor.contains(t)) onCloseRef.current();
    };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('mousedown', outside);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('mousedown', outside);
    };
  }, [anchor]);

  // The panel is drawn once its place is known; then put the cursor in the search box
  const isPlaced = box !== null;
  useEffect(() => {
    if (isPlaced) searchRef.current?.focus({ preventScroll: true });
  }, [isPlaced]);

  const close = () => {
    onClose();
    anchor.focus();
  };
  const pick = (item?: LineItemDefinition) => {
    if (!item) return;
    if (item.id === currentItemId) close();
    else onPick(rowId, item.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length === 0) return;
      byKeyboard.current = true;
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
      e.preventDefault();
      pick(results[active]);
    }
  };

  if (!box) return null;

  let lastHeading = '';
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Choose an account for this line"
      onKeyDown={handleKeyDown}
      style={box}
      className="no-print z-[140] flex flex-col overflow-hidden font-sans bg-th-surface text-th-text border-2 border-th-border-strong rounded-xl shadow-2xl"
    >
      <div className="p-3 space-y-2 border-b border-th-border shrink-0">
        {rows.length === 1 ? (
          <div className="text-xs text-th-muted break-words">
            In your file: <span className="font-bold text-th-text">{rowLabel(rows[0])}</span>
          </div>
        ) : (
          <label className="block text-xs text-th-muted">
            This account has {rows.length} lines from your file. Which one should move?
            <select
              value={rowId}
              onChange={(e) => setRowId(e.target.value)}
              className="mt-1 w-full min-h-[36px] px-2 text-sm font-bold text-th-text bg-th-input border border-th-border-strong rounded-lg"
            >
              {rows.map((r) => (
                <option key={r.rowId} value={r.rowId}>
                  {rowLabel(r)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-th-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or UACS code, or scroll to browse"
              aria-label="Search accounts"
              className="w-full min-h-[38px] pl-8 pr-2 text-sm font-semibold text-th-text bg-th-input border border-th-border-strong rounded-lg focus:outline-hidden focus:border-th-accent"
            />
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close account list"
            className="w-9 h-9 grid place-items-center rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto p-1.5">
        {results.length === 0 && (
          <div className="p-5 text-center text-sm text-th-muted">No account matches &quot;{query}&quot;.</div>
        )}
        {results.map((item, index) => {
          const heading = [item.subsection, item.group, item.subgroup]
            .filter((p, i, all) => p && p !== all[i - 1])
            .join(' › ');
          const showHeading = heading !== lastHeading;
          lastHeading = heading;
          const isCurrent = item.id === currentItemId;
          return (
            <React.Fragment key={item.id}>
              {showHeading && <div className="px-2.5 pt-2.5 pb-1 text-xs font-bold text-th-muted">{heading}</div>}
              <button
                type="button"
                data-index={index}
                data-account={item.id}
                onMouseMove={() => {
                  byKeyboard.current = false;
                  if (active !== index) setActive(index);
                }}
                onClick={() => pick(item)}
                className={`w-full text-left px-2.5 py-2 rounded-lg text-sm flex items-start gap-2 cursor-pointer ${
                  index === active ? 'bg-th-subtle' : ''
                } ${isCurrent ? 'font-bold' : 'font-medium'}`}
              >
                <span className="flex-1 min-w-0 break-words leading-snug">{item.name}</span>
                {isCurrent ? (
                  <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-th-accent-text">
                    <Check className="w-3.5 h-3.5" /> Now
                  </span>
                ) : (
                  usedItemIds.has(item.id) && (
                    <span className="shrink-0 text-xs text-th-muted" title="Another line of your file is already under this account. Their amounts would be added together.">
                      Has an amount
                    </span>
                  )
                )}
                {item.uacs && <span className="shrink-0 text-xs font-mono text-th-muted pt-px">{item.uacs}</span>}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {onRemove && (
        <div className="p-3 border-t border-th-border bg-th-subtle shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <button
            type="button"
            onClick={() => {
              onRemove(rowId);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-bold rounded-lg border-2 border-red-700 text-red-700 dark:text-red-300 dark:border-red-400 bg-th-surface hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Leave this line out of the upload
          </button>
          <span className="text-xs text-th-muted">
            The statement may stop balancing. To bring it back, tick it again in Edit accounts &amp; amounts.
          </span>
        </div>
      )}
    </div>,
    document.body
  );
};
