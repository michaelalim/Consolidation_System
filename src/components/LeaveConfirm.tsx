import React, { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';

/**
 * "Close without saving?" for windows where amounts are typed: Esc, ✕ or Cancel with something
 * typed asks first, so nothing is lost by accident. "Keep typing" is the default answer.
 *
 *   const leave = useLeaveConfirm(somethingTyped, onClose, 'The amounts you typed will be lost.');
 *   …onClick={leave.requestClose}… and render {leave.node}
 */
export function useLeaveConfirm(dirty: boolean, onClose: () => void, lostText = 'The amounts you typed will be lost.') {
  const [asking, setAsking] = useState(false);
  const state = useRef({ dirty, onClose, asking });
  state.current = { dirty, onClose, asking };

  // Stable, so Esc handlers set up once still see the latest state
  const requestClose = useCallback(() => {
    const { dirty: d, onClose: close, asking: a } = state.current;
    if (a) setAsking(false); // Esc on the question goes back to typing
    else if (d) setAsking(true);
    else close();
  }, []);

  const node = asking
    ? createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 anim-overlay no-print">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="leave-confirm-title"
            aria-describedby="leave-confirm-text"
            className="anim-pop w-full max-w-md bg-th-surface rounded-2xl shadow-2xl border-2 border-amber-500/70 p-6"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0">
                <h4 id="leave-confirm-title" className="text-lg font-bold text-th-text">
                  Close without saving?
                </h4>
                <p id="leave-confirm-text" className="mt-1 text-base text-th-muted">
                  {lostText}
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setAsking(false);
                  state.current.onClose();
                }}
                className="px-4 py-2.5 text-base font-bold text-red-700 dark:text-red-300 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                Close and lose them
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setAsking(false)}
                className="px-5 py-2.5 text-base font-bold rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-sm cursor-pointer"
              >
                Keep typing
              </button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return { requestClose, node, asking };
}
