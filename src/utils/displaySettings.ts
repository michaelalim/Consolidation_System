import { useEffect, useState } from 'react';

const CHANGE_EVENT = 'deped-ro6:display-settings-changed';

/** A yes/no choice about what the statements show, saved on this computer. Off unless turned on. */
function displaySetting(storageKey: string) {
  const get = (): boolean => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  };
  const set = (on: boolean): void => {
    try {
      localStorage.setItem(storageKey, String(on));
    } catch {
      // storage can be blocked; the default stays in use
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  const use = (): boolean => {
    const [on, setOn] = useState(get);
    useEffect(() => {
      const reload = () => setOn(get());
      window.addEventListener(CHANGE_EVENT, reload);
      window.addEventListener('storage', reload);
      return () => {
        window.removeEventListener(CHANGE_EVENT, reload);
        window.removeEventListener('storage', reload);
      };
    }, []);
    return on;
  };
  return { get, set, use };
}

const inventoryAllowances = displaySetting('deped_ro6_show_inventory_allowances_v1');
/** Whether statements list the empty "Allowance for Impairment" lines under Inventories. */
export const setShowInventoryAllowances = inventoryAllowances.set;
export const useShowInventoryAllowances = inventoryAllowances.use;

const impairmentLosses = displaySetting('deped_ro6_show_impairment_losses_v1');
/** Whether statements list the empty "Accumulated Impairment Losses" lines under property and other assets. */
export const setShowImpairmentLosses = impairmentLosses.set;
export const useShowImpairmentLosses = impairmentLosses.use;

/** Which lines the statements list even when they have no amount. */
export interface EmptyLineChoices {
  inventoryAllowances: boolean;
  impairmentLosses: boolean;
}
export const getEmptyLineChoices = (): EmptyLineChoices => ({
  inventoryAllowances: inventoryAllowances.get(),
  impairmentLosses: impairmentLosses.get(),
});
export const useEmptyLineChoices = (): EmptyLineChoices => ({
  inventoryAllowances: inventoryAllowances.use(),
  impairmentLosses: impairmentLosses.use(),
});

const uacsCodes = displaySetting('deped_ro6_show_uacs_codes_v1');
/** Whether statements show each account's UACS code before its name. */
export const getShowUacs = uacsCodes.get;
export const setShowUacs = uacsCodes.set;
export const useShowUacs = uacsCodes.use;
