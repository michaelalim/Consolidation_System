import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';

const SHOW_FOR_MS = 20000;

/**
 * A small bar at the bottom of the screen right after a big change (saving amounts,
 * clearing an office's year, moving data): says what happened, with one Undo button.
 * It disappears after 20 seconds, but waits while the pointer is over it.
 */
export const UndoBar: React.FC<{
  offer: { id: number; text: string } | null;
  onUndo: () => void;
  onClose: () => void;
}> = ({ offer, onUndo, onClose }) => {
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!offer || hovered) return;
    const t = window.setTimeout(onClose, SHOW_FOR_MS);
    return () => window.clearTimeout(t);
  }, [offer, hovered, onClose]);

  if (!offer) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="no-print fixed z-[45] bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] sm:w-auto sm:max-w-[560px] anim-fade"
    >
      <div className="flex items-center gap-3 rounded-xl border-2 border-th-border-strong bg-th-surface shadow-2xl pl-4 pr-2 py-2.5">
        <span className="text-base font-semibold text-th-text flex-1 min-w-0">{offer.text}</span>
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover cursor-pointer shrink-0"
        >
          <RotateCcw className="w-4 h-4" /> Undo
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle-hover cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
