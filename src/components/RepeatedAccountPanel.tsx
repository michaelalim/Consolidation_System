import React from 'react';
import { Check } from 'lucide-react';
import { LineItemDefinition } from '../types/fs';
import { ExtractedPositionRow } from '../utils/excelImportPosition';
import { formatAccounting } from '../utils/formatters';

interface RepeatedAccountPanelProps {
  accountId: string;
  /** The lines of the file that are under this account. */
  rows: ExtractedPositionRow[];
  columns: { colKey: string; label: string }[];
  /** Where an account of this name can go (empty when the name is used only once). */
  placements: LineItemDefinition[];
  isCombined: boolean;
  onMove: (row: ExtractedPositionRow, lineItemId: string) => void;
  onBrowse: (row: ExtractedPositionRow, anchor: HTMLElement) => void;
  onCombine: () => void;
  onUncombine: () => void;
}

/** "Revenue › Miscellaneous Income": the part of the statement an account is in. */
const placementLabel = (item: LineItemDefinition): string =>
  [item.subsection, item.group, item.subgroup]
    .filter((part): part is string => Boolean(part))
    .filter((part, i, all) => part.toLowerCase() !== all[i - 1]?.toLowerCase())
    .join(' › ');

/** Separates (or combines) lines of the file that landed on the same account, right on the statement. */
export const RepeatedAccountPanel: React.FC<RepeatedAccountPanelProps> = ({
  accountId,
  rows,
  columns,
  placements,
  isCombined,
  onMove,
  onBrowse,
  onCombine,
  onUncombine,
}) => (
  <div
    data-repeated-panel={accountId}
    className="print:hidden my-1.5 w-full max-w-xl p-3 rounded-lg bg-amber-50 border border-amber-400 text-slate-900 font-sans font-normal not-italic text-xs space-y-2.5"
  >
    <div className="font-semibold">
      {isCombined
        ? `These ${rows.length} rows are added together. You can still move one of them.`
        : 'Move a row to where it belongs, or combine them if they are the same account.'}
    </div>

    {rows.map((row) => {
      const isTyped = row.rowId.startsWith('manual-row-');
      return (
        <div
          key={row.rowId}
          data-repeated-row={row.rowId}
          className="p-2.5 rounded-lg bg-white border border-amber-300 space-y-2"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-bold text-sm">
              {row.rawName.trim() || 'Typed line'}{' '}
              <span className="font-semibold text-xs text-slate-600">
                ({isTyped ? 'added by hand' : `row ${row.excelRowNumber}`})
              </span>
            </span>
            <span className="flex flex-wrap gap-x-4 tabular-nums">
              {columns.map(({ colKey, label }) => (
                <span key={colKey}>
                  <span className="text-slate-600">{label}:</span>{' '}
                  <span className="font-bold">{formatAccounting(row.amountsByTargetId[colKey] || 0)}</span>
                </span>
              ))}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {placements.map((place) => {
              const isHere = place.id === accountId;
              return (
                <button
                  key={place.id}
                  type="button"
                  data-placement={place.id}
                  aria-pressed={isHere}
                  disabled={isHere}
                  onClick={() => onMove(row, place.id)}
                  className={`inline-flex items-center gap-1 text-left px-2.5 py-1.5 rounded-md border font-bold ${
                    isHere
                      ? 'bg-blue-100 border-blue-500 text-blue-950'
                      : 'bg-white hover:bg-blue-50 border-slate-400 text-slate-900 cursor-pointer'
                  }`}
                >
                  {isHere && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  {isHere ? 'Now in ' : 'Move to '}
                  {placementLabel(place)}
                </button>
              );
            })}
            <button
              type="button"
              data-browse-row={row.rowId}
              onClick={(e) => onBrowse(row, e.currentTarget)}
              className="px-2.5 py-1.5 rounded-md border border-slate-400 bg-white hover:bg-blue-50 font-bold cursor-pointer"
            >
              {placements.length > 0 ? 'Other account…' : 'Move to another account…'}
            </button>
          </div>
        </div>
      );
    })}

    <button
      type="button"
      onClick={isCombined ? onUncombine : onCombine}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold cursor-pointer ${
        isCombined
          ? 'bg-white hover:bg-slate-100 border border-slate-400 text-slate-900'
          : 'bg-emerald-700 hover:bg-emerald-800 text-white'
      }`}
    >
      {!isCombined && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
      {isCombined ? 'Undo combining' : 'Combine them'}
    </button>
  </div>
);
