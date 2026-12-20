import React, { useState, useRef, useEffect } from 'react';
import { tw, IS_FUNDS_APP } from '../appVariant';
import { FileSpreadsheet, ChevronDown, FileText, Layers } from 'lucide-react';
import { FinancialStatementType } from './FinancialStatementSidebar';

interface ExportExcelMenuProps {
  selectedStatement: FinancialStatementType;
  isCondensed: boolean;
  mode: 'divisional' | 'consolidated';
  divisionName?: string;
  onExportCurrent: () => void;
  onExportWhole: () => void;
}

const getSpecificStatementLabel = (
  stmt: FinancialStatementType,
  mode: 'divisional' | 'consolidated'
): string => {
  const prefix = mode === 'consolidated' ? 'Consolidated ' : '';
  switch (stmt) {
    case 'position':
      return `${prefix}Statement of Financial Position`;
    case 'performance':
      return `${prefix}Statement of Financial Performance`;
    case 'cash_flows':
      return `${prefix}Statement of Cash Flows`;
    case 'net_assets':
      return `${prefix}Statement of Changes in Net Assets/Equity`;
    case 'budget_comparison':
      return `${prefix}Statement of Comparison of Budget and Actual Amounts`;
  }
};

const hasCondensedForm = (stmt: FinancialStatementType) =>
  stmt === 'position' || stmt === 'performance' || stmt === 'cash_flows';

export const ExportExcelMenu: React.FC<ExportExcelMenuProps> = ({
  selectedStatement,
  mode,
  divisionName,
  onExportCurrent,
  onExportWhole,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const specificLabel = getSpecificStatementLabel(selectedStatement, mode);
  const wholeLabel =
    mode === 'divisional'
      ? tw('Export whole financial statement of this division')
      : 'Export whole consolidated financial statement';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-sm font-semibold text-th-excel-fg bg-th-excel hover:bg-th-excel-hover border border-th-excel-border rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <FileSpreadsheet className="w-4 h-4 shrink-0" />
        <span>{IS_FUNDS_APP ? 'Export Excel' : 'Excel'}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Excel export options"
          className="anim-drop absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-th-surface border border-th-border-strong shadow-xl z-50 overflow-hidden"
        >
          <div className="px-3.5 py-2 bg-th-subtle/70 border-b border-th-border text-[11px] font-semibold uppercase tracking-wider text-th-muted flex items-center justify-between gap-2">
            <span>A4 Excel Workbook (.xlsx)</span>
            <span>No Gridlines · Frozen Panes</span>
          </div>

          <div className="p-1.5 space-y-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false);
                onExportCurrent();
              }}
              className="w-full px-3 py-2.5 rounded-lg text-left hover:bg-th-subtle-hover transition-colors flex items-start gap-2.5 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-th-accent-text shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-th-text leading-snug">
                  {IS_FUNDS_APP ? `Export ${specificLabel}` : 'This statement'}
                </div>
                <div className="text-xs text-th-muted mt-0.5">
                  {!IS_FUNDS_APP && <>{specificLabel} · </>}
                  {hasCondensedForm(selectedStatement)
                    ? 'Detailed and condensed versions, linked (2 sheets)'
                    : 'This statement only (1 sheet)'}
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false);
                onExportWhole();
              }}
              className="w-full px-3 py-2.5 rounded-lg text-left hover:bg-th-subtle-hover transition-colors flex items-start gap-2.5 cursor-pointer"
            >
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-th-text leading-snug">
                  {IS_FUNDS_APP ? wholeLabel : 'All five statements'}
                </div>
                <div className="text-xs text-th-muted mt-0.5 truncate">
                  All 5 statements with condensed versions{divisionName ? ` for ${divisionName}` : ''} (8 sheets)
                </div>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
