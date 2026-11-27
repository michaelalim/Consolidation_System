import React from 'react';
import {
  Menu,
  ChevronLeft,
  ChevronRight,
  Settings,
  Scale,
  Sun,
  Moon,
} from 'lucide-react';
import { Division } from '../types/fs';
import { ActiveTab } from './Navbar';
import { YEAR_RANGE, getComparativeYear } from '../utils/yearUtils';
import { useTheme } from '../context/ThemeContext';

interface TopContextBarProps {
  activeTab: ActiveTab;
  divisions: Division[];
  selectedDivisionId: string;
  onSelectDivision: (id: string) => void;
  selectedYear: string;
  onSelectYear: (yr: string) => void;
  onOpenMobileMenu: () => void;
  onOpenOptions: () => void;
  isAuditOpen: boolean;
  onToggleAudit: () => void;
  isBalanced: boolean;
  failedChecksCount: number;
  passedChecksCount: number;
  totalChecksCount: number;
  isFullWidth?: boolean;
}

export const TopContextBar: React.FC<TopContextBarProps> = ({
  activeTab,
  divisions,
  selectedDivisionId,
  onSelectDivision,
  selectedYear,
  onSelectYear,
  onOpenMobileMenu,
  onOpenOptions,
  isAuditOpen,
  onToggleAudit,
  isBalanced,
  failedChecksCount,
  passedChecksCount,
  totalChecksCount,
  isFullWidth = false,
}) => {
  const { isDark, toggleDarkMode } = useTheme();
  const currentDivisionIndex = divisions.findIndex((d) => d.id === selectedDivisionId);
  const hasPrevDivision = currentDivisionIndex > 0;
  const hasNextDivision =
    currentDivisionIndex >= 0 && currentDivisionIndex < divisions.length - 1;
  const isRegionalScope = activeTab === 'consolidated' || activeTab === 'matrix';

  return (
    <header className="sticky top-0 z-30 bg-th-surface/95 backdrop-blur-sm border-b border-th-border no-print transition-colors">
      <div
        className={`${
          isFullWidth ? 'max-w-none' : 'max-w-[1680px]'
        } mx-auto px-4 sm:px-6 lg:px-8 min-h-[68px] py-2.5 flex flex-wrap items-center justify-between gap-3`}
      >
        {/* Top-Left (Z-Start): Office & Fiscal Year */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl bg-th-primary text-th-primary-fg text-sm font-bold cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5 shrink-0" />
            <span>Menu</span>
          </button>

          {/* Office Picker */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm font-bold text-th-muted whitespace-nowrap">
              Office:
            </span>
            {isRegionalScope ? (
              <span className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-th-subtle border border-th-border text-sm font-bold text-th-text flex items-center whitespace-normal sm:whitespace-nowrap">
                All Region VI Offices (Consolidated)
              </span>
            ) : (
              <div className="inline-flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (hasPrevDivision) {
                      onSelectDivision(divisions[currentDivisionIndex - 1].id);
                    }
                  }}
                  disabled={!hasPrevDivision}
                  className="min-w-[38px] min-h-[40px] flex items-center justify-center rounded-xl bg-th-subtle hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed border border-th-border-strong text-th-text cursor-pointer"
                  title="Previous Office"
                  aria-label="Previous Office"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={selectedDivisionId}
                  onChange={(e) => onSelectDivision(e.target.value)}
                  aria-label="Select Office"
                  className="min-h-[40px] min-w-0 max-w-[46vw] sm:max-w-[260px] md:max-w-none px-3 py-1.5 rounded-xl bg-th-input border border-th-border-strong text-sm sm:text-base font-bold text-th-text cursor-pointer focus:outline-hidden focus:border-th-accent"
                >
                  {divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (hasNextDivision) {
                      onSelectDivision(divisions[currentDivisionIndex + 1].id);
                    }
                  }}
                  disabled={!hasNextDivision}
                  className="min-w-[38px] min-h-[40px] flex items-center justify-center rounded-xl bg-th-subtle hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed border border-th-border-strong text-th-text cursor-pointer"
                  title="Next Office"
                  aria-label="Next Office"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <span className="hidden sm:inline text-th-border-strong" aria-hidden="true">
            ·
          </span>

          {/* Fiscal Year Picker */}
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-bold text-th-muted whitespace-nowrap">
              Year:
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const prevYr = String(Number(selectedYear) - 1);
                  if (YEAR_RANGE.includes(prevYr)) onSelectYear(prevYr);
                }}
                disabled={!YEAR_RANGE.includes(String(Number(selectedYear) - 1))}
                className="min-w-[38px] min-h-[40px] flex items-center justify-center rounded-xl bg-th-subtle hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed border border-th-border-strong text-th-text cursor-pointer"
                title="Previous Year"
                aria-label="Previous Year"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={selectedYear}
                onChange={(e) => onSelectYear(e.target.value)}
                aria-label="Select Fiscal Year"
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-th-input border border-th-border-strong text-sm sm:text-base font-bold text-th-text cursor-pointer focus:outline-hidden focus:border-th-accent"
              >
                {YEAR_RANGE.map((yr) => (
                  <option key={yr} value={yr}>
                    FY {yr}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const nextYr = String(Number(selectedYear) + 1);
                  if (YEAR_RANGE.includes(nextYr)) onSelectYear(nextYr);
                }}
                disabled={!YEAR_RANGE.includes(String(Number(selectedYear) + 1))}
                className="min-w-[38px] min-h-[40px] flex items-center justify-center rounded-xl bg-th-subtle hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed border border-th-border-strong text-th-text cursor-pointer"
                title="Next Year"
                aria-label="Next Year"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <span className="hidden md:inline text-xs font-mono font-medium text-th-muted whitespace-nowrap">
              vs FY {getComparativeYear(selectedYear)}
            </span>
          </div>
        </div>

        {/* Top-Right: Quick Brightness, Audit Checks, Data/Offices/Display Settings */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="min-w-[40px] min-h-[40px] px-3 py-1.5 rounded-xl bg-th-subtle hover:bg-th-subtle-hover border border-th-border text-th-text transition-colors inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle Light or Dark Mode"
          >
            {isDark ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
            <span className="hidden xl:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAudit}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-sm font-bold border transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              isAuditOpen
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : isBalanced
                ? 'bg-th-subtle text-th-text border-th-border-strong hover:bg-th-subtle-hover'
                : 'bg-amber-100 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 border-amber-400 dark:border-amber-700 hover:bg-amber-200/80'
            }`}
            title="Inspect the 6 cross-statement audit checks"
          >
            <Scale className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">
              {isBalanced
                ? `Checks Passed (${passedChecksCount}/${totalChecksCount})`
                : `${failedChecksCount} Check${failedChecksCount === 1 ? '' : 's'} to Review`}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenOptions}
            aria-label="Data, Offices & Display Settings"
            title="Data, Offices & Display Settings"
            className={`min-w-[40px] min-h-[40px] px-3.5 py-1.5 rounded-xl text-sm font-bold border transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'options'
                ? 'bg-th-accent text-th-accent-fg border-th-accent shadow-xs'
                : 'bg-th-subtle text-th-text border-th-border-strong hover:bg-th-subtle-hover'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">Settings</span>
          </button>
        </div>
      </div>
    </header>
  );
};
