import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { tw } from '../appVariant';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * A short welcome tour: a few tips that point at the main parts of the screen.
 * Shown once on first open; replay it from About & User Guide.
 */
const DONE_KEY = 'deped_ro6_tour_done_v1';
export const START_TOUR_EVENT = 'deped-ro6:start-tour';

interface Step {
  /** data-tour value of the element to point at; none = centred card. */
  target?: string;
  title: string;
  body: string;
}

const STEPS: Step[] = [
  {
    title: 'Welcome!',
    body: 'This app keeps, checks, combines and prints the financial statements of DepEd Region VI. Here is a 1-minute tour of where things are.',
  },
  {
    target: 'menu',
    title: 'The menu',
    body: 'Everything starts here: enter data, see one office’s report, the whole region added together, or every office side by side.',
  },
  {
    target: 'office-year',
    title: 'Office and fiscal year',
    body: 'Choose the office and year you are working on. Every page follows what you pick here.',
  },
  {
    target: 'upload',
    title: 'Add a statement',
    body: 'Click Upload Excel and choose your statement file. You check it before anything is saved.',
  },
  {
    target: 'checks',
    title: 'Checks',
    body: 'This tells you whether the statements agree with each other. Green means all good; orange shows what to look at.',
  },
  {
    target: 'settings',
    title: 'Settings',
    body: 'Back up your data, lock finished years, see the change history and check for updates here.',
  },
];

function visibleTarget(name?: string): HTMLElement | null {
  if (!name) return null;
  const els = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return els.find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0) || null;
}

export const WelcomeTour: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // Only steps whose target is on screen (e.g. Upload Excel only on the Encode page, menu hidden on phones)
  const steps = open ? STEPS.filter((s) => !s.target || visibleTarget(s.target)) : STEPS;
  const step = steps[Math.min(index, steps.length - 1)];

  const finish = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(DONE_KEY, 'true');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let firstOpen = false;
    try {
      firstOpen = !localStorage.getItem(DONE_KEY);
    } catch {
      firstOpen = false;
    }
    const start = () => {
      setIndex(0);
      setOpen(true);
    };
    const t = firstOpen ? window.setTimeout(start, 1200) : undefined;
    window.addEventListener(START_TOUR_EVENT, start);
    return () => {
      if (t) window.clearTimeout(t);
      window.removeEventListener(START_TOUR_EVENT, start);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = visibleTarget(step?.target);
      if (el) el.scrollIntoView({ block: 'nearest' });
      setRect(el ? el.getBoundingClientRect() : null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, step?.target, index]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, finish]);

  if (!open || !step) return null;

  const isLast = index >= steps.length - 1;
  const pad = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(360, vw - 32);
  // Put the card below the highlighted part, or above / beside it when there is no room
  let cardStyle: React.CSSProperties = { left: (vw - cardW) / 2, top: vh / 2 - 110, width: cardW };
  if (rect) {
    const below = rect.bottom + pad + 12;
    const left = Math.min(Math.max(16, rect.left), vw - cardW - 16);
    if (rect.width < 360 && rect.right + cardW + 32 < vw && rect.height > vh * 0.5) {
      cardStyle = { left: rect.right + pad + 12, top: Math.max(16, rect.top + 40), width: cardW };
    } else if (below + 220 < vh) {
      cardStyle = { left, top: below, width: cardW };
    } else {
      cardStyle = { left, top: Math.max(16, rect.top - pad - 232), width: cardW };
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[200] no-print" role="dialog" aria-modal="true" aria-label="Welcome tour">
      {rect ? (
        <div
          className="absolute rounded-xl transition-all duration-200 pointer-events-none ring-4 ring-th-accent"
          style={{
            left: rect.left - pad,
            top: rect.top - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: '0 0 0 9999px rgba(3, 8, 20, 0.62)',
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(3,8,20,0.62)]" />
      )}
      <div
        className="absolute anim-pop rounded-2xl bg-th-surface border border-th-border-strong shadow-2xl p-5 space-y-3"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-th-accent-text">
              {index + 1} of {steps.length}
            </div>
            <h3 className="text-lg font-bold text-th-text">{tw(step.title)}</h3>
          </div>
          <button
            type="button"
            onClick={finish}
            aria-label="Close the tour"
            className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-base text-th-text leading-relaxed">{tw(step.body)}</p>
        <div className="flex items-center justify-between gap-2 pt-1">
          <button type="button" onClick={finish} className="text-sm font-bold text-th-muted hover:text-th-text cursor-pointer">
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex((i) => i - 1)}
                className="min-h-[38px] px-3.5 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? finish() : setIndex((i) => i + 1))}
              className="min-h-[38px] px-4 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover cursor-pointer"
              autoFocus
            >
              {isLast ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
