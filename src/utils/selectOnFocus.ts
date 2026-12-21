import type { FocusEvent } from 'react';
import { IS_FUNDS_APP } from '../appVariant';

/**
 * Selects a box's text when the user moves into it, so a new amount replaces the old one,
 * but not when the box only gets focus back because the user returned to the app
 * (Alt+Tab, clicking the window): then typing carries on where it stopped.
 */
let returningToWindow = false;
if (typeof window !== 'undefined') {
  window.addEventListener('blur', () => {
    returningToWindow = true;
  });
  // The box's own focus event comes with the window's, so wait a moment before clearing
  window.addEventListener('focus', () => {
    window.setTimeout(() => {
      returningToWindow = false;
    }, 0);
  });
}

export function selectOnFocus(e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
  // RO Consolidation App: selects every time, as before
  if (returningToWindow && !IS_FUNDS_APP) {
    returningToWindow = false;
    return;
  }
  e.currentTarget.select();
}
