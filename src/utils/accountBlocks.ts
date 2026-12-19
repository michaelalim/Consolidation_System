import type { MouseEvent } from 'react';

const clearHighlight = (root: Element) =>
  root.querySelectorAll('tr[data-block-hover]').forEach((row) => row.removeAttribute('data-block-hover'));

/**
 * Pointing at any line of an account lights up the whole account: its amount, depreciation,
 * impairment and Net Value. Rows belong together when they carry the same data-block.
 * Screen only (see index.css); spread these on the statement sheet.
 */
export const accountBlockHover = {
  onMouseOver: (e: MouseEvent<HTMLElement>) => {
    const row = (e.target as Element).closest<HTMLElement>('tr[data-block]');
    if (row?.hasAttribute('data-block-hover')) return;
    clearHighlight(e.currentTarget);
    if (!row) return;
    const block = row.dataset.block!;
    e.currentTarget
      .querySelectorAll(`tr[data-block="${CSS.escape(block)}"]`)
      .forEach((r) => r.setAttribute('data-block-hover', ''));
  },
  onMouseLeave: (e: MouseEvent<HTMLElement>) => clearHighlight(e.currentTarget),
};
