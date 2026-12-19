import { useEffect, useState } from 'react';

const SHOW_INVENTORY_ALLOWANCES_KEY = 'deped_ro6_show_inventory_allowances_v1';
const CHANGE_EVENT = 'deped-ro6:display-settings-changed';

/** Whether statements list the empty "Allowance for Impairment" lines under Inventories. Off by default. */
export function getShowInventoryAllowances(): boolean {
  try {
    return localStorage.getItem(SHOW_INVENTORY_ALLOWANCES_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setShowInventoryAllowances(show: boolean): void {
  try {
    localStorage.setItem(SHOW_INVENTORY_ALLOWANCES_KEY, String(show));
  } catch {
    // storage can be blocked; the default stays in use
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useShowInventoryAllowances(): boolean {
  const [show, setShow] = useState(getShowInventoryAllowances);
  useEffect(() => {
    const reload = () => setShow(getShowInventoryAllowances());
    window.addEventListener(CHANGE_EVENT, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(CHANGE_EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, []);
  return show;
}
