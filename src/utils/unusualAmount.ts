import { formatAccounting } from './formatters';

/** How many times bigger or smaller than last year counts as "unusual". */
export const UNUSUAL_RATIO = 10;

/**
 * Compares a typed amount with the same account's amount for the year before. Returns a short
 * plain note when it is 10 times bigger or smaller (often an extra or missing digit), or null.
 */
export function unusualVsPrior(value: number | null, prior: number | undefined, priorYear: string): string | null {
  if (value === null || prior === undefined) return null;
  const a = Math.abs(value);
  const b = Math.abs(prior);
  if (a < 0.005 || b < 0.005) return null;
  const ratio = a / b;
  if (ratio >= UNUSUAL_RATIO) {
    return `About ${Math.round(ratio)} times FY ${priorYear} (₱ ${formatAccounting(prior, false)}). Check for an extra digit.`;
  }
  if (ratio <= 1 / UNUSUAL_RATIO) {
    return `Only about 1/${Math.round(1 / ratio)} of FY ${priorYear} (₱ ${formatAccounting(prior, false)}). Check for a missing digit.`;
  }
  return null;
}

/** Data attributes that let the amount readout warn while typing. */
export function priorAttrs(prior: number | undefined, priorYear: string): Record<string, string> {
  return typeof prior === 'number' && Math.abs(prior) >= 0.005
    ? { 'data-prior-amount': String(prior), 'data-prior-year': priorYear }
    : {};
}
