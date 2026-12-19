import { useEffect, useState } from 'react';

/**
 * Finished ("locked") fiscal years: their saved amounts can't be changed until unlocked.
 * Shared with the team through backups (the key starts with deped_ro6_).
 */
const KEY = 'deped_ro6_locked_years_v1';
const EVENT = 'deped-ro6:locked-years-changed';

export function readLockedYears(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

export function isYearLocked(year: string): boolean {
  return readLockedYears().has(String(year));
}

export function setYearLocked(year: string, locked: boolean) {
  const years = readLockedYears();
  if (locked) years.add(String(year));
  else years.delete(String(year));
  try {
    localStorage.setItem(KEY, JSON.stringify(Array.from(years).sort()));
  } catch {
    // storage blocked; the lock applies for this visit only
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The locked years; updates everywhere when one is locked or unlocked. */
export function useLockedYears(): Set<string> {
  const [years, setYears] = useState<Set<string>>(() => readLockedYears());
  useEffect(() => {
    const reload = () => setYears(readLockedYears());
    window.addEventListener(EVENT, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, []);
  return years;
}
