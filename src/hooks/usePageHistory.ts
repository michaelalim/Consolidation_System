import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Back and Forward over the pages opened in the app, like a web browser.
 * A "page" is whatever `place` describes (here: the left-menu page, the statement shown and
 * the Settings section). Opening a new page after going back drops the pages ahead, as a
 * browser does.
 */
export function usePageHistory<T>(place: T, sameAs: (a: T, b: T) => boolean, goTo: (p: T) => void) {
  const stack = useRef<T[]>([place]);
  const index = useRef(0);
  const moving = useRef<T | null>(null);
  const [, redraw] = useState(0);

  useEffect(() => {
    const here = stack.current[index.current];
    if (sameAs(here, place)) return;
    // A change made by Back or Forward lands exactly where it was sent
    if (moving.current !== null && sameAs(moving.current, place)) {
      moving.current = null;
      return;
    }
    moving.current = null;
    stack.current = [...stack.current.slice(0, index.current + 1), place].slice(-100);
    index.current = stack.current.length - 1;
    redraw((n) => n + 1);
  }, [place, sameAs]);

  const step = useCallback(
    (by: -1 | 1) => {
      const next = index.current + by;
      if (next < 0 || next >= stack.current.length) return;
      index.current = next;
      moving.current = stack.current[next];
      goTo(stack.current[next]);
      redraw((n) => n + 1);
    },
    [goTo]
  );

  return {
    canGoBack: index.current > 0,
    canGoForward: index.current < stack.current.length - 1,
    goBack: useCallback(() => step(-1), [step]),
    goForward: useCallback(() => step(1), [step]),
  };
}
