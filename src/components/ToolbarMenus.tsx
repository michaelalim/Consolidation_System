import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Printer, SlidersHorizontal, FileText, BookOpen, Layers } from 'lucide-react';
import { StatementTextSizeControl } from './StatementTextSize';
import { IS_FUNDS_APP } from '../appVariant';
import { RowGuides, setRowGuides, useRowGuides } from '../utils/rowGuides';

const ROW_GUIDE_CHOICES: { value: RowGuides; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'lines', label: 'Light lines' },
  { value: 'dots', label: 'Dotted lines' },
];

/** Row guides: none, light lines or dotted lines (screen only). */
const RowGuidesControl: React.FC = () => {
  const value = useRowGuides();
  return (
    <div className="px-3 py-2.5 border-t border-th-border">
      <div className="text-sm font-bold text-th-text">Row guides</div>
      <div role="radiogroup" aria-label="Row guides" className="mt-1.5 inline-flex rounded-lg border border-th-border-strong overflow-hidden">
        {ROW_GUIDE_CHOICES.map((c) => (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={value === c.value}
            onClick={() => setRowGuides(c.value)}
            className={`px-3 py-1.5 text-sm font-bold whitespace-nowrap cursor-pointer ${
              value === c.value ? 'bg-th-accent text-th-accent-fg' : 'text-th-muted hover:bg-th-subtle-hover hover:text-th-text'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-th-muted mt-1.5">Helps follow a row across. Not printed.</p>
    </div>
  );
};

/** Opens and closes a drop-down; closes on a click elsewhere or Escape. */
function useDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);
  return { isOpen, setIsOpen, ref };
}

const Check: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }> = ({
  checked,
  onChange,
  label,
  hint,
}) => (
  <label className="flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-th-subtle-hover cursor-pointer select-none">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 w-[18px] h-[18px] shrink-0 cursor-pointer accent-th-accent"
    />
    <span>
      <span className="block text-sm font-bold text-th-text">{label}</span>
      <span className="block text-xs text-th-muted mt-0.5">{hint}</span>
    </span>
  </label>
);

/** "Display" drop-down: settings that change only what is shown on screen. */
export const DisplayMenu: React.FC<{
  showZeroRows?: { checked: boolean; onChange: (v: boolean) => void };
  showUacs?: { checked: boolean; onChange: (v: boolean) => void };
  /** Region VI: show last year's column beside this year. */
  showPrior?: { checked: boolean; onChange: (v: boolean) => void; year: string };
}> = ({ showZeroRows, showUacs, showPrior }) => {
  const { isOpen, setIsOpen, ref } = useDropdown();
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-1.5 text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
      >
        <SlidersHorizontal className="w-4 h-4 shrink-0 text-th-muted" />
        <span>{IS_FUNDS_APP ? 'Display' : 'View'}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label={IS_FUNDS_APP ? 'Display settings' : 'View settings'}
          className="anim-drop absolute left-0 mt-2 w-80 rounded-xl bg-th-surface border border-th-border-strong shadow-xl z-50 p-1.5 space-y-1"
        >
          {showZeroRows && (
            <Check
              checked={showZeroRows.checked}
              onChange={showZeroRows.onChange}
              label={IS_FUNDS_APP ? 'Show zero rows' : 'Show ₱0 lines'}
              hint="Also list accounts with no amount"
            />
          )}
          {showUacs && (
            <Check
              checked={showUacs.checked}
              onChange={showUacs.onChange}
              label="Show UACS codes"
              hint="Small code after each account name"
            />
          )}
          {showPrior && (
            <Check
              checked={showPrior.checked}
              onChange={showPrior.onChange}
              label="Show last year beside it"
              hint={`FY ${showPrior.year} column next to this year`}
            />
          )}
          <RowGuidesControl />
          {IS_FUNDS_APP && (
            <div className="px-3 py-2.5 border-t border-th-border">
              <StatementTextSizeControl view="fs_view" />
              <p className="text-xs text-th-muted mt-1.5">Size of the statement on screen only.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/** "Print" drop-down: the official copy, a large-print copy for reading, and all statements. */
export const PrintMenu: React.FC<{
  officialLabel: string;
  onPrintOfficial: () => void;
  onPrintReading: () => void;
  onPrintAll?: () => void;
  /** Region VI: what "This statement" means, e.g. "Statement of Financial Position · FY 2025". */
  statementName?: string;
}> = ({ officialLabel, onPrintOfficial, onPrintReading, onPrintAll, statementName }) => {
  const { isOpen, setIsOpen, ref } = useDropdown();
  const item = (
    icon: React.ReactNode,
    title: string,
    hint: string,
    onClick: () => void
  ) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setIsOpen(false);
        onClick();
      }}
      className="w-full px-3 py-2.5 rounded-lg text-left hover:bg-th-subtle-hover flex items-start gap-2.5 cursor-pointer"
    >
      {icon}
      <span className="min-w-0">
        <span className="block text-sm font-bold text-th-text leading-snug">{title}</span>
        <span className="block text-xs text-th-muted mt-0.5">{hint}</span>
      </span>
    </button>
  );
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 min-h-[40px] px-4 py-1.5 text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover rounded-lg shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Printer className="w-4 h-4 shrink-0" />
        <span>Print</span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div
          role="menu"
          aria-label="Print options"
          className="anim-drop absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-th-surface border border-th-border-strong shadow-xl z-50 p-1.5 space-y-1"
        >
          {item(
            <FileText className="w-4 h-4 text-th-accent-text shrink-0 mt-0.5" />,
            IS_FUNDS_APP ? officialLabel : 'This statement',
            IS_FUNDS_APP ? 'This statement on A4, ready to submit' : `${statementName ?? 'The statement on screen'}, A4, ready to submit`,
            onPrintOfficial
          )}
          {!IS_FUNDS_APP &&
            onPrintAll &&
            item(
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />,
              'All five statements',
              'One document, detailed and condensed',
              onPrintAll
            )}
          {item(
            <BookOpen className="w-4 h-4 text-th-accent-text shrink-0 mt-0.5" />,
            IS_FUNDS_APP ? 'Print for reading' : 'Large-print copy',
            IS_FUNDS_APP ? 'Larger text for checking on paper, marked "Review copy"' : 'Bigger text for reviewing on paper, marked "Review copy"',
            onPrintReading
          )}
          {IS_FUNDS_APP &&
            onPrintAll &&
            item(
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />,
              'Print all statements',
              'All five statements with condensed versions, as one document',
              onPrintAll
            )}
        </div>
      )}
    </div>
  );
};
