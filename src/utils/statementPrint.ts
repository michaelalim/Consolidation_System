/**
 * Prepares the statements right before printing: always one A4 page wide, over as many pages as needed.
 *  - An account stays on one page with its depreciation and Net Value, a heading with the line
 *    under it, and a total with the line above it.
 *  - When the last page would hold only a few lines, the text is tightened slightly to avoid that,
 *    or made slightly larger when tightening is not enough.
 * The printed look itself is in index.css (.fs-paper inside @media print).
 */

import { IS_FUNDS_APP } from '../appVariant';

const PX_PER_MM = 96 / 25.4;
// Must match @page in index.css: A4 portrait with 12mm / 14mm margins
const PAGE_WIDTH = (210 - 2 * 14) * PX_PER_MM;
const PAGE_HEIGHT = (297 - 2 * 12) * PX_PER_MM;

/** Sizes to try, in order: normal, then tighter, then slightly larger. */
const SCALES = [
  ...Array.from({ length: 16 }, (_, i) => 1 - i / 100),
  ...Array.from({ length: 10 }, (_, i) => 1 + (i + 1) / 100),
];
/**
 * Region VI app: statements print at this size, like the official COA printouts (about 8.5 pt
 * instead of 12 pt). Budget vs. Actual and the RO app keep the full size.
 */
const REGION_PRINT_SIZE = 0.72;
const baseSize = (sheet: HTMLElement) =>
  IS_FUNDS_APP || sheet.dataset.statement === 'budget_comparison' ? 1 : REGION_PRINT_SIZE;

/** A last page at least this full is left alone. */
const ENOUGH_ON_LAST_PAGE = 1 / 3;

const leftIndent = (row: HTMLTableRowElement) =>
  row.cells[0] ? parseFloat(getComputedStyle(row.cells[0]).paddingLeft) || 0 : 0;

/** Marks each row that must not be separated from the next one. */
function markKeepWithNext(sheet: HTMLElement) {
  sheet.querySelectorAll('tbody').forEach((body) => {
    const rows = [...body.rows];
    const indents = rows.map(leftIndent);
    rows.forEach((row, i) => {
      const next = rows[i + 1];
      const sameAccount = !!row.dataset.block && row.dataset.block === next?.dataset.block;
      const isHeading =
        indents[i + 1] > indents[i] || [...row.cells].slice(1).every((c) => !c.textContent?.trim());
      const nextIsTotal = /^\s*(net\s|total\b)/i.test(next?.cells[0]?.textContent || '');
      row.toggleAttribute('data-keep-with-next', !!next && (sameAccount || isHeading || nextIsTotal));
    });
  });
}

/** How many pages the copy takes at its current width, and how full the last one is (0 to 1). */
function paginate(copy: HTMLElement, pageHeight: number) {
  const top = copy.getBoundingClientRect().top;
  const headerHeight = copy.querySelector('thead')?.getBoundingClientRect().height || 0;
  const rows = [...copy.querySelectorAll<HTMLElement>('tbody > tr')];
  let pages = 1;
  let pageStart = 0;
  let space = pageHeight;
  for (let i = 0; i < rows.length; ) {
    let last = i;
    while (last < rows.length - 1 && rows[last].hasAttribute('data-keep-with-next')) last++;
    const start = rows[i].getBoundingClientRect().top - top;
    const end = rows[last].getBoundingClientRect().bottom - top;
    if (end - pageStart > space && start > pageStart) {
      pages++;
      pageStart = start;
      space = pageHeight - headerHeight; // the column headings repeat on every page
    }
    while (end - pageStart > space) {
      pages++;
      pageStart += space;
    }
    i = last + 1;
  }
  const used = copy.getBoundingClientRect().height - pageStart;
  return { pages, lastPage: used / space };
}

function chooseScale(sheet: HTMLElement): number {
  const copy = sheet.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('.no-print').forEach((el) => el.remove());
  copy.classList.add('fs-print-measure');
  document.body.appendChild(copy);
  try {
    // Largest size at which the widest table still fits across the page. One sheet that is too
    // wide would otherwise make the browser shrink everything printed along with it.
    const base = baseSize(sheet);
    copy.style.width = `${PAGE_WIDTH / base}px`;
    const needed = copy.scrollWidth;
    const fits = needed > PAGE_WIDTH / base + 1 ? Math.floor((PAGE_WIDTH / base / needed) * 100) / 100 : 1;
    let best = { scale: fits * base, lastPage: -1 };
    for (const size of SCALES) {
      if (size > 1 && fits < 1) continue;
      const scale = size * fits * base;
      copy.style.width = `${PAGE_WIDTH / scale}px`;
      const { pages, lastPage } = paginate(copy, PAGE_HEIGHT / scale);
      if (copy.scrollWidth > PAGE_WIDTH / scale + 1) continue;
      if (pages === 1 || lastPage >= ENOUGH_ON_LAST_PAGE) return scale;
      if (lastPage > best.lastPage) best = { scale, lastPage };
    }
    return best.scale;
  } finally {
    copy.remove();
  }
}

/** Large print for reading: the biggest of these sizes at which the statement still fits across A4. */
const REVIEW_SCALES = [1.4, 1.3, 1.2, 1.1, 1];

function chooseReviewScale(sheet: HTMLElement): number {
  const copy = sheet.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('.no-print').forEach((el) => el.remove());
  copy.classList.add('fs-print-measure');
  document.body.appendChild(copy);
  try {
    for (const scale of REVIEW_SCALES) {
      copy.style.width = `${PAGE_WIDTH / scale}px`;
      if (copy.scrollWidth <= PAGE_WIDTH / scale + 1) return scale;
    }
    return 1;
  } finally {
    copy.remove();
  }
}

const isReviewPrint = () => document.documentElement.getAttribute('data-print-mode') === 'review';

/**
 * Prints a large-print copy for reading and checking, marked "Review copy – not for submission".
 * The official printout is not affected.
 */
export function printReviewCopy() {
  const root = document.documentElement;
  root.setAttribute('data-print-mode', 'review');
  const done = () => {
    root.removeAttribute('data-print-mode');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

/** Runs for every way of printing, including Ctrl+P and "Print all 5 statements". */
export function installStatementPrint() {
  // Region VI app: print with the light look even in Dark mode, so no dark-mode colour (such as a
  // blue-grey line) reaches the paper. Dark mode comes back after printing.
  let wasDark = false;
  window.addEventListener('beforeprint', () => {
    const root = document.documentElement;
    // Only ever set here, so a second "before print" (some browsers send two) keeps the note.
    if (!IS_FUNDS_APP && root.classList.contains('dark')) {
      wasDark = true;
      root.classList.remove('dark');
    }
  });
  window.addEventListener('afterprint', () => {
    if (wasDark) document.documentElement.classList.add('dark');
    wasDark = false;
  });
  window.addEventListener('beforeprint', () => {
    const review = isReviewPrint();
    document.querySelectorAll<HTMLElement>('.fs-paper').forEach((sheet) => {
      markKeepWithNext(sheet);
      sheet.style.setProperty('--fs-print-scale', (review ? chooseReviewScale(sheet) : chooseScale(sheet)).toFixed(3));
    });
  });
}
