import React from 'react';

/**
 * An account's UACS code, placed after its name in small gray text so the names keep their
 * usual indentation when codes are shown.
 */
export const UacsCode: React.FC<{ code?: string; show: boolean }> = ({ code, show }) =>
  show && code ? (
    <>
      {' '}
      <span data-uacs className="ml-1.5 font-sans text-[0.72em] font-normal not-italic tabular-nums whitespace-nowrap text-slate-500 print:text-black">
        {code}
      </span>
    </>
  ) : null;
