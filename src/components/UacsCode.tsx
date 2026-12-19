import React from 'react';
import { Hash } from 'lucide-react';
import { setShowUacs, useShowUacs } from '../utils/displaySettings';

/** An account's UACS code, placed before its name on a statement. */
export const UacsCode: React.FC<{ code?: string; show: boolean }> = ({ code, show }) =>
  show && code ? (
    <>
      <span data-uacs className="mr-1.5 font-sans text-[0.85em] font-normal not-italic tabular-nums whitespace-nowrap text-slate-600 print:text-black">
        {code}
      </span>{' '}
    </>
  ) : null;

/** Statement toolbar button that shows or hides the UACS codes. */
export const UacsToggleButton: React.FC = () => {
  const show = useShowUacs();
  return (
    <button
      type="button"
      aria-pressed={show}
      onClick={() => setShowUacs(!show)}
      className={`min-h-[40px] px-3.5 py-1.5 text-sm font-bold rounded-lg border transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
        show
          ? 'bg-th-primary text-th-primary-fg border-th-primary'
          : 'bg-th-surface text-th-text border-th-border-strong hover:bg-th-subtle'
      }`}
    >
      <Hash className={`w-4 h-4 shrink-0 ${show ? '' : 'text-th-muted'}`} />
      <span>{show ? 'Hide UACS Codes' : 'Show UACS Codes'}</span>
    </button>
  );
};
