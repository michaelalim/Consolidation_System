import { IS_FUNDS_APP } from '../appVariant';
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
    // An account's rows share a data-block; any other account line (it has an .fs-name)
    // lights up on its own.
    const tr = (e.target as Element).closest<HTMLElement>('tr');
    // (RO Consolidation App: only account blocks, as before)
    const row = tr && (tr.hasAttribute('data-block') || (!IS_FUNDS_APP && tr.querySelector('.fs-name'))) ? tr : null;
    if (row?.hasAttribute('data-block-hover')) return;
    clearHighlight(e.currentTarget);
    if (!row) return;
    const block = row.dataset.block;
    const rows = block
      ? Array.from(e.currentTarget.querySelectorAll(`tr[data-block="${CSS.escape(block)}"]`))
      : [row];
    // Mark the top and bottom rows so the highlight is drawn as one framed block.
    rows.forEach((r, i) => {
      const edge = rows.length === 1 ? 'only' : i === 0 ? 'first' : i === rows.length - 1 ? 'last' : 'mid';
      r.setAttribute('data-block-hover', edge);
    });
  },
  onMouseLeave: (e: MouseEvent<HTMLElement>) => clearHighlight(e.currentTarget),
};
