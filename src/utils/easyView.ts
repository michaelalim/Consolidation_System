import { useEffect, useState } from 'react';

/**
 * "Easy view": stronger contrast, bigger buttons and boxes, thick outlines round whatever is
 * selected, and no animations. A personal setting (not shared through backups), applied to the
 * whole app through html[data-easy-view="on"]; the styles are in index.css.
 */
const KEY = 'deped_ro6_easy_view_v1';
const EVENT = 'deped-ro6:easy-view-changed';

export function readEasyView(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

function apply(on: boolean) {
  if (on) document.documentElement.setAttribute('data-easy-view', 'on');
  else document.documentElement.removeAttribute('data-easy-view');
}

/** Call once at start-up so the setting is in place before the first screen is drawn. */
export function installEasyView() {
  apply(readEasyView());
}

export function setEasyView(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Storage blocked: applies for this visit only
  }
  apply(on);
  window.dispatchEvent(new Event(EVENT));
}

export function useEasyView(): boolean {
  const [on, setOn] = useState(readEasyView);
  useEffect(() => {
    const sync = () => setOn(readEasyView());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return on;
}
