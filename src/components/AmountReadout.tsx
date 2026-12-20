import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { amountInWords } from '../utils/amountWords';
import { unusualVsPrior } from '../utils/unusualAmount';

/**
 * While an amount is typed into any amount box, a small box under it shows the amount with
 * commas and in words, so a missing or extra digit stands out. Region VI app; screen only.
 */
const SELECTOR = 'input[inputmode="decimal"]';

export const AmountReadout: React.FC = () => {
  const [state, setState] = useState<{ text: string; words: string; warn: string | null; anchorTop: number; anchorBottom: number; left: number } | null>(
    null
  );

  useEffect(() => {
    let current: HTMLInputElement | null = null;
    const update = () => {
      if (!current || !document.contains(current) || document.activeElement !== current) {
        setState(null);
        return;
      }
      const raw = current.value.trim();
      const value = parseNumberInput(raw);
      if (!raw || !isFinite(value) || Math.abs(value) < 0.005) {
        setState(null);
        return;
      }
      const r = current.getBoundingClientRect();
      setState({
        text: formatAccounting(value, false),
        words: amountInWords(value),
        warn: current.dataset.priorAmount
          ? unusualVsPrior(value, Number(current.dataset.priorAmount), current.dataset.priorYear || '')
          : null,
        anchorTop: r.top,
        anchorBottom: r.bottom,
        left: Math.max(8, Math.min(r.right - 360, window.innerWidth - 368)),
      });
    };
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      current = t instanceof HTMLInputElement && t.matches(SELECTOR) ? t : null;
      update();
    };
    const onInput = (e: Event) => {
      if (e.target === current) update();
    };
    const onFocusOut = () => window.setTimeout(update, 0);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('input', onInput);
    document.addEventListener('focusout', onFocusOut);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('input', onInput);
      document.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, []);

  // Keep the box on screen: below the box being typed in, or above it when there is no room.
  const boxRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!state || !el) return;
    const h = el.offsetHeight;
    const below = state.anchorBottom + 6;
    const top = below + h <= window.innerHeight - 8 ? below : Math.max(8, state.anchorTop - 6 - h);
    setPos((p) => (p && p.top === top && p.left === state.left ? p : { top, left: state.left }));
  }, [state]);

  if (!state) return null;
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      data-amount-readout=""
      ref={boxRef}
      style={{ top: pos?.top ?? state.anchorBottom + 6, left: state.left, visibility: pos ? 'visible' : 'hidden' }}
      className="no-print fixed z-[90] w-[360px] pointer-events-none px-3 py-2 rounded-lg border border-th-border-strong bg-th-surface shadow-xl"
    >
      <div className="font-mono text-base font-bold text-th-text tabular-nums">₱ {state.text}</div>
      <div className="text-sm text-th-muted leading-snug">{state.words}</div>
      {state.warn && (
        <div data-unusual-amount="" className="mt-1.5 pt-1.5 border-t border-amber-400/60 text-sm font-bold text-amber-800 dark:text-amber-200 leading-snug">
          {state.warn}
        </div>
      )}
    </div>,
    document.body
  );
};
