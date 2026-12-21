import { IS_FUNDS_APP, tw } from '../appVariant';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Keyboard, X } from 'lucide-react';

/** Keyboard shortcuts, in plain words (Region VI app). Opened from the left menu or with "?". */
const GROUPS: { title: string; rows: [string[], string][] }[] = [
  {
    title: 'Anywhere',
    rows: [
      [['?'], 'Show this list'],
      [['Alt', '1'], 'Balance Sheet (Alt + 2 to 5: the other statements)'],
      [['Alt', '↓'], tw('Next office')],
      [['Alt', '↑'], tw('Previous office')],
      ...(IS_FUNDS_APP
        ? []
        : ([
            [['Alt', '←'], 'Back to the page you were on'],
            [['Alt', '→'], 'Forward again'],
          ] as [string[], string][])),
      [['Ctrl', 'P'], 'Print the statement on screen'],
      [['Esc'], 'Close a window or message'],
    ],
  },
  {
    title: 'Typing amounts',
    rows: [
      [['Enter'], 'Go to the next amount'],
      [['Shift', 'Enter'], 'Save the Budget vs. Actual table'],
      [['Tab'], 'Go to the next box'],
    ],
  },
  {
    title: 'Notes on accounts',
    rows: [[['Ctrl', 'Enter'], 'Save the note']],
  },
];

export const ShortcutsCard: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs anim-overlay no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onClick={(e) => e.stopPropagation()}
        className="anim-pop w-full max-w-lg max-h-[90vh] overflow-y-auto bg-th-surface rounded-2xl shadow-2xl border-2 border-th-border"
      >
        <div className="px-6 pt-5 pb-3 flex items-center gap-3">
          <Keyboard className="w-6 h-6 text-th-accent-text" aria-hidden="true" />
          <h3 id="shortcuts-title" className="flex-1 text-lg font-bold text-th-text">
            Keyboard shortcuts
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-th-muted hover:text-th-text cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 pb-6 space-y-4">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h4 className="text-sm font-bold uppercase tracking-wide text-th-muted">{g.title}</h4>
              <ul className="mt-1.5 divide-y divide-th-border">
                {g.rows.map(([keys, what]) => (
                  <li key={what} className="flex items-center gap-4 py-2">
                    <span className="w-36 shrink-0 flex items-center gap-1 whitespace-nowrap">
                      {keys.map((k, i) => (
                        <React.Fragment key={k}>
                          {i > 0 && <span className="text-th-muted text-sm">+</span>}
                          <kbd className="min-w-[2rem] px-2 py-0.5 rounded-md border border-th-border-strong bg-th-subtle text-th-text text-sm font-bold font-sans text-center">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </span>
                    <span className="text-base text-th-text">{what}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
};
