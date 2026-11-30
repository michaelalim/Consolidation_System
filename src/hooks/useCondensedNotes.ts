import { useCallback, useEffect, useState } from 'react';
import { CONDENSED_NOTES_STORAGE_KEY, loadCondensedNotes } from '../utils/condensedPerformance';

const CHANGE_EVENT = 'deped-ro6:condensed-notes-changed';

/**
 * Notes for the condensed statements, shared by every place that shows them
 * (Single Office Report, Region VI Consolidated, the Live Preview side panel and
 * the Excel upload preview). A note typed in one place shows in the others at once.
 */
export function useCondensedNotes(): [Record<string, string>, (key: string, value: string) => void] {
  const [notes, setNotes] = useState<Record<string, string>>(() => loadCondensedNotes());

  useEffect(() => {
    const reload = () => setNotes(loadCondensedNotes());
    const onStorage = (e: StorageEvent) => {
      if (e.key === CONDENSED_NOTES_STORAGE_KEY) reload();
    };
    window.addEventListener(CHANGE_EVENT, reload);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, reload);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setNote = useCallback((key: string, value: string) => {
    const next = { ...loadCondensedNotes(), [key]: value };
    try {
      localStorage.setItem(CONDENSED_NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage can be blocked; the note still shows for this visit
    }
    setNotes(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [notes, setNote];
}
