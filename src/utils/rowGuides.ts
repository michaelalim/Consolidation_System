import { useEffect, useState } from 'react';

/**
 * Row guides on the statements (screen only): none (default), a faint line under each
 * account row, or dotted lines from each name to its amounts. A personal setting, applied
 * through html[data-row-guides]; the styles are in index.css.
 */
export type RowGuides = 'none' | 'lines' | 'dots';
export const ROW_GUIDES_KEY = 'deped_ro6_row_guides_v1';
const EVENT = 'deped-ro6:row-guides-changed';

export function readRowGuides(): RowGuides {
  try {
    const v = localStorage.getItem(ROW_GUIDES_KEY);
    return v === 'lines' || v === 'dots' ? v : 'none';
  } catch {
    return 'none';
  }
}

function apply(v: RowGuides) {
  if (v === 'none') document.documentElement.removeAttribute('data-row-guides');
  else document.documentElement.setAttribute('data-row-guides', v);
}

/** Call once at start-up. */
export function installRowGuides() {
  apply(readRowGuides());
}

export function setRowGuides(v: RowGuides) {
  try {
    localStorage.setItem(ROW_GUIDES_KEY, v);
  } catch {
    // Storage blocked: applies for this visit only
  }
  apply(v);
  window.dispatchEvent(new Event(EVENT));
}

export function useRowGuides(): RowGuides {
  const [v, setV] = useState(readRowGuides);
  useEffect(() => {
    const sync = () => setV(readRowGuides());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return v;
}
