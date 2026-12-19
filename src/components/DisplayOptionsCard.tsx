import React from 'react';
import { ListFilter } from 'lucide-react';
import {
  setShowImpairmentLosses,
  setShowInventoryAllowances,
  useShowImpairmentLosses,
  useShowInventoryAllowances,
} from '../utils/displaySettings';

/** Settings → Display options: rarely needed choices about what the statements list. */
export const DisplayOptionsCard: React.FC = () => {
  const showAllowances = useShowInventoryAllowances();
  const showImpairment = useShowImpairmentLosses();
  return (
    <details className="group rounded-xl border border-th-border bg-th-subtle/60">
      <summary className="cursor-pointer select-none list-none px-4 py-3 flex items-center gap-2 text-base font-bold text-th-text">
        <ListFilter className="w-5 h-5 shrink-0 text-th-accent-text" />
        Display options
        <span className="ml-auto text-sm font-semibold text-th-muted group-open:hidden">Show</span>
        <span className="ml-auto text-sm font-semibold text-th-muted hidden group-open:inline">Hide</span>
      </summary>
      <label className="px-4 pb-4 flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={showAllowances}
          onChange={(e) => setShowInventoryAllowances(e.target.checked)}
          className="mt-1 w-4 h-4 shrink-0 cursor-pointer"
        />
        <span>
          <span className="block text-base font-bold text-th-text">Show allowances under Inventories</span>
          <span className="block text-sm text-th-muted mt-0.5">
            Lists &quot;Allowance for Impairment&quot; and &quot;Net Value&quot; under each inventory account on the
            statements, printouts and Excel files. When this is off, an allowance still shows if it has an amount, so
            the lines always add up to the total.
          </span>
        </span>
      </label>
      <label className="px-4 pb-4 flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={showImpairment}
          onChange={(e) => setShowImpairmentLosses(e.target.checked)}
          className="mt-1 w-4 h-4 shrink-0 cursor-pointer"
        />
        <span>
          <span className="block text-base font-bold text-th-text">Show empty impairment losses</span>
          <span className="block text-sm text-th-muted mt-0.5">
            Lists every &quot;Accumulated Impairment Losses&quot; line under Property, Plant and Equipment and other
            non-current assets, even with no amount. When this is off, a line with an amount still shows.
          </span>
        </span>
      </label>
    </details>
  );
};
