import { useCallback, useEffect, useState } from 'react';
import { LineItemDefinition } from '../types/fs';

const STORAGE_KEY = 'deped_ro6_collapsed_subaccounts_v1';
const CHANGE_EVENT = 'deped-ro6:collapsed-subaccounts-changed';

/**
 * Parent → sub-accounts within one list of accounts, worked out from UACS codes:
 * a parent ends in "000" (e.g. 5010299000) and its sub-accounts share the first
 * seven digits (5010299011, 5010299012, …).
 */
export function getSubAccounts(items: LineItemDefinition[]): Map<string, LineItemDefinition[]> {
  const parents = new Map<string, LineItemDefinition>();
  items.forEach((it) => {
    if (it.uacs && /^\d{10}$/.test(it.uacs) && it.uacs.endsWith('000')) parents.set(it.uacs.slice(0, 7), it);
  });
  const children = new Map<string, LineItemDefinition[]>();
  items.forEach((it) => {
    if (!it.uacs || !/^\d{10}$/.test(it.uacs) || it.uacs.endsWith('000')) return;
    const parent = parents.get(it.uacs.slice(0, 7));
    if (!parent || parent.id === it.id) return;
    const list = children.get(parent.id) || [];
    list.push(it);
    children.set(parent.id, list);
  });
  return children;
}

/** Which parent accounts are shown as one collapsed line. Remembered, and shared by all statements. */
export function useCollapsedParents(): [Set<string>, (parentId: string) => void] {
  const read = () => {
    try {
      return new Set<string>(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
    } catch {
      return new Set<string>();
    }
  };
  const [collapsed, setCollapsed] = useState<Set<string>>(read);

  useEffect(() => {
    const reload = () => setCollapsed(read());
    window.addEventListener(CHANGE_EVENT, reload);
    return () => window.removeEventListener(CHANGE_EVENT, reload);
  }, []);

  const toggle = useCallback((parentId: string) => {
    const next = read();
    if (next.has(parentId)) next.delete(parentId);
    else next.add(parentId);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
    } catch {
      // storage can be blocked; the choice still applies for this visit
    }
    setCollapsed(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [collapsed, toggle];
}
