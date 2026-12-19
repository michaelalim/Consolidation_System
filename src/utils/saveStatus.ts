import { useEffect, useState } from 'react';

/**
 * What the "Saved" note in the top bar shows: when amounts were last saved, whether saving
 * failed, and how much work is open but not saved yet (typed changes, an uploaded file).
 */
interface SaveStatus {
  lastSaved: Date | null;
  failed: boolean;
  /** Open, unsaved work by where it is (e.g. typed amounts, an uploaded file). */
  unsaved: Record<string, number>;
}

const EVENT = 'deped-ro6:save-status';
let status: SaveStatus = { lastSaved: null, failed: false, unsaved: {} };

function update(next: Partial<SaveStatus>) {
  status = { ...status, ...next };
  window.dispatchEvent(new Event(EVENT));
}

export function markSaved() {
  update({ lastSaved: new Date(), failed: false });
}

export function markSaveFailed() {
  update({ failed: true });
}

/** Reports open, unsaved work (count 0 clears it). */
export function setUnsavedWork(source: string, count: number) {
  if ((status.unsaved[source] || 0) === count) return;
  const unsaved = { ...status.unsaved };
  if (count > 0) unsaved[source] = count;
  else delete unsaved[source];
  update({ unsaved });
}

export function useSaveStatus(): SaveStatus {
  const [s, setS] = useState(status);
  useEffect(() => {
    const sync = () => setS(status);
    window.addEventListener(EVENT, sync);
    sync();
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return s;
}
