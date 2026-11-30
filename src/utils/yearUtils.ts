import { useEffect, useState } from 'react';

/**
 * Fiscal years shown in the app: 2024 to 2026 to start with, plus any year the
 * user adds ("+ Add FY …" in the Fiscal year picker). Added years are remembered
 * on this computer. A year that already has saved amounts is always listed.
 */
export const EARLIEST_YEAR = 2024;
export const BASE_LATEST_YEAR = 2026;

const ADDED_YEARS_KEY = 'deped_ro6_added_years_v1';
const CHANGE_EVENT = 'deped-ro6:years-changed';

function readAddedYears(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(ADDED_YEARS_KEY) || '[]');
    return Array.isArray(raw) ? raw.map(Number).filter((y) => Number.isInteger(y) && y > BASE_LATEST_YEAR) : [];
  } catch {
    return [];
  }
}

function buildRange(extra: number[]): string[] {
  const latest = Math.max(BASE_LATEST_YEAR, ...extra);
  return Array.from({ length: latest - EARLIEST_YEAR + 1 }, (_, i) => String(EARLIEST_YEAR + i));
}

/** Years after 2026 that already have saved amounts, so their data is never hidden. */
function readYearsWithSavedData(): number[] {
  try {
    const store = JSON.parse(localStorage.getItem('deped_ro6_fs_data_v1') || '{}');
    return Object.keys(store || {})
      .map(Number)
      .filter((y) => Number.isInteger(y) && y > BASE_LATEST_YEAR && y <= 2099)
      .filter((y) => Object.values(store[String(y)] || {}).some((div) => Object.keys(div || {}).length > 0));
  } catch {
    return [];
  }
}

/**
 * The list of fiscal years. It is one shared array that is updated in place when a
 * year is added, so every place that reads it sees the new year.
 */
export const YEAR_RANGE: string[] = buildRange([...readAddedYears(), ...readYearsWithSavedData()]);

function setLatestYear(latest: number) {
  const next = buildRange([latest]);
  YEAR_RANGE.splice(0, YEAR_RANGE.length, ...next);
  try {
    const added = next.map(Number).filter((y) => y > BASE_LATEST_YEAR);
    localStorage.setItem(ADDED_YEARS_KEY, JSON.stringify(added));
  } catch {
    // storage can be blocked; the year still shows for this visit
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The latest fiscal year in the list. */
export function getLatestYear(): number {
  return Number(YEAR_RANGE[YEAR_RANGE.length - 1]);
}

/** Adds the year after the latest one (e.g. 2027) and returns it. */
export function addNextYear(): string {
  const next = getLatestYear() + 1;
  setLatestYear(next);
  return String(next);
}

/** Makes sure these years are listed (used for years that already have saved amounts). */
export function ensureYearsListed(years: string[]): void {
  const wanted = years.map(Number).filter((y) => Number.isInteger(y) && y > getLatestYear() && y <= 2099);
  if (wanted.length > 0) setLatestYear(Math.max(...wanted));
}

/** Re-renders a component when a year is added. Returns the current list. */
export function useYearRange(): string[] {
  const [, setTick] = useState(0);
  useEffect(() => {
    const onChange = () => setTick((t) => t + 1);
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, []);
  return YEAR_RANGE;
}

/**
 * Automatically computes comparative prior year (Year - 1)
 */
export function getComparativeYear(year: string): string {
  const num = parseInt(year, 10);
  if (isNaN(num) || num <= EARLIEST_YEAR) return '2023';
  return (num - 1).toString();
}

/**
 * Returns the current calendar year, kept within the listed fiscal years.
 */
export function getDefaultFiscalYear(): string {
  const currentYear = new Date().getFullYear();
  if (currentYear < EARLIEST_YEAR) return EARLIEST_YEAR.toString();
  if (currentYear > getLatestYear()) return String(getLatestYear());
  return currentYear.toString();
}
