import React, { useEffect, useRef } from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
import { IS_DESKTOP_APP, useUpdateCheck } from '../hooks/useUpdateCheck';
import { useLockedYears } from '../utils/lockedYears';
import { SaveStatusNote } from './SaveStatusNote';
import {
  Menu,
  ChevronLeft,
  ChevronRight,
  Settings,
  Scale,
} from 'lucide-react';
import { Division } from '../types/fs';
import { ActiveTab } from './Navbar';
import { YEAR_RANGE, addNextYear, getLatestYear, useYearRange } from '../utils/yearUtils';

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
  /** How many checks the panel lists, so the button and the panel show the same number */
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
  totalChecksCount,
  isFullWidth = false,
}) => {
  // Checks the download page when the app opens (at most every 6 hours)
  const updateAvailable = useUpdateCheck(IS_DESKTOP_APP).result?.status === 'available';
  const lockedYears = useLockedYears();
  // Share the top bar's real height (it grows when it wraps) so side panels start right below it
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const publish = () =>
      document.documentElement.style.setProperty('--topbar-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useYearRange(); // re-render when a year is added
  const currentDivisionIndex = divisions.findIndex((d) => d.id === selectedDivisionId);
  const hasPrevDivision = currentDivisionIndex > 0;
  const hasNextDivision =
    currentDivisionIndex >= 0 && currentDivisionIndex < divisions.length - 1;
  const isRegionalScope = activeTab === 'consolidated' || activeTab === 'matrix' || activeTab === 'status';

  return (
    <header ref={headerRef} className="app-topbar sticky top-0 z-30 bg-th-surface/95 backdrop-blur-sm border-b border-th-border no-print transition-colors">
      <div
        className={`${
          isFullWidth ? 'max-w-none' : 'max-w-[1680px]'
        } mx-auto px-4 sm:px-6 lg:px-8 min-h-[72px] py-3 flex flex-wrap items-center justify-between gap-3`}
      >
        {/* Top-Left: Office & Fiscal Year */}
        <div className="flex flex-wrap items-end gap-3 sm:gap-4 min-w-0" data-tour="office-year">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden self-end inline-flex items-center gap-2 min-h-[42px] px-3 py-1.5 rounded-lg bg-th-primary text-th-primary-fg text-sm font-bold cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span>Menu</span>
          </button>

          {/* Office Picker */}
          <div className="flex flex-col min-w-0">
            <span className={IS_FUNDS_APP ? 'ridge-label text-th-muted mb-1 pl-0.5' : 'sr-only'}>{tw('Office')}</span>
            {isRegionalScope ? (
              <span className="min-h-[42px] px-3 py-1.5 rounded-lg bg-th-subtle border border-th-border text-sm font-bold text-th-text flex items-center whitespace-normal sm:whitespace-nowrap">
                {tw('All Region VI Offices')}
              </span>
            ) : (
              <div className="inline-flex items-stretch h-[42px] rounded-lg border border-th-border-strong bg-th-input overflow-hidden divide-x divide-th-border shadow-2xs min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (hasPrevDivision) {
                      onSelectDivision(divisions[currentDivisionIndex - 1].id);
                    }
                  }}
                  disabled={!hasPrevDivision}
                  className="w-10 flex items-center justify-center bg-th-subtle/50 hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed text-th-text transition-colors cursor-pointer shrink-0"
                  title={tw('Previous Office')}
                  aria-label={tw('Previous Office')}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <select
                  value={selectedDivisionId}
                  onChange={(e) => onSelectDivision(e.target.value)}
                  aria-label={tw('Select Office')}
                  className="min-w-0 max-w-[44vw] sm:max-w-[240px] md:max-w-none px-3 bg-transparent text-[0.95rem] font-bold text-th-text cursor-pointer focus:outline-hidden"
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
                  className="w-10 flex items-center justify-center bg-th-subtle/50 hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed text-th-text transition-colors cursor-pointer shrink-0"
                  title={tw('Next Office')}
                  aria-label={tw('Next Office')}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {/* Fiscal Year Picker */}
          <div className="flex flex-col">
            <span className={IS_FUNDS_APP ? 'ridge-label text-th-muted mb-1 pl-0.5' : 'sr-only'}>
              Fiscal year
              {lockedYears.has(selectedYear) && <span className={`ml-1.5 normal-case tracking-normal ${IS_FUNDS_APP ? 'text-th-accent-text' : 'text-th-text font-semibold'}`} title="This year is locked (finished)">🔒 Locked</span>}
            </span>
            <div className="inline-flex items-stretch h-[42px] rounded-lg border border-th-border-strong bg-th-input overflow-hidden divide-x divide-th-border shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  const prevYr = String(Number(selectedYear) - 1);
                  if (YEAR_RANGE.includes(prevYr)) onSelectYear(prevYr);
                }}
                disabled={!YEAR_RANGE.includes(String(Number(selectedYear) - 1))}
                className="w-10 flex items-center justify-center bg-th-subtle/50 hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed text-th-text transition-colors cursor-pointer shrink-0"
                title="Previous Year"
                aria-label="Previous Year"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <select
                value={selectedYear}
                onChange={(e) => {
                  if (e.target.value === '__add_year__') {
                    const next = getLatestYear() + 1;
                    if (window.confirm(`Add fiscal year ${next} to the list?`)) {
                      onSelectYear(addNextYear());
                    }
                    return;
                  }
                  onSelectYear(e.target.value);
                }}
                aria-label="Select Fiscal Year"
                className="px-3 bg-transparent text-[0.95rem] font-bold text-th-text cursor-pointer focus:outline-hidden"
              >
                {YEAR_RANGE.map((yr) => (
                  <option key={yr} value={yr}>
                    FY {yr}
                    {lockedYears.has(yr) ? ' 🔒' : ''}
                  </option>
                ))}
                {getLatestYear() < 2099 && (
                  <option value="__add_year__">+ Add FY {getLatestYear() + 1}</option>
                )}
              </select>
              <button
                type="button"
                onClick={() => {
                  const nextYr = String(Number(selectedYear) + 1);
                  if (YEAR_RANGE.includes(nextYr)) onSelectYear(nextYr);
                }}
                disabled={!YEAR_RANGE.includes(String(Number(selectedYear) + 1))}
                className="w-10 flex items-center justify-center bg-th-subtle/50 hover:bg-th-subtle-hover disabled:opacity-35 disabled:cursor-not-allowed text-th-text transition-colors cursor-pointer shrink-0"
                title="Next Year"
                aria-label="Next Year"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Top-Right: Audit Checks & Settings */}
        <div className="flex flex-wrap items-end gap-2 shrink-0 max-w-full self-end">
          <SaveStatusNote />

          <button
            type="button"
            onClick={onToggleAudit}
            data-tour="checks"
            className={`min-h-[42px] px-4 py-1.5 rounded-lg text-sm font-bold border transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              isAuditOpen
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : isBalanced
                ? 'bg-th-surface text-th-text border-th-border-strong hover:bg-th-subtle'
                : 'bg-amber-100 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 border-amber-400 dark:border-amber-700 hover:bg-amber-200/80'
            }`}
            title={`See the ${totalChecksCount} checks between statements`}
          >
            <Scale className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline tabular-nums">
              {isBalanced
                ? `${IS_FUNDS_APP ? 'All ' : ''}${totalChecksCount} checks passed`
                : `${failedChecksCount} check${failedChecksCount === 1 ? ' needs' : 's need'} attention`}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenOptions}
            aria-label={tw('Settings: data and offices')}
            data-tour="settings"
            title={updateAvailable ? 'Settings · a new version is available' : tw('Settings: data and offices')}
            className={`ridge-round relative min-w-[42px] min-h-[42px] ${IS_FUNDS_APP ? 'px-4' : 'px-2.5 justify-center'} py-1.5 rounded-lg text-sm font-bold border transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'options'
                ? 'bg-th-accent text-th-accent-fg border-th-accent shadow-2xs'
                : 'bg-th-surface text-th-text border-th-border-strong hover:bg-th-subtle'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className={IS_FUNDS_APP ? 'hidden md:inline' : 'sr-only'}>Settings</span>
            {updateAvailable && (
              <span
                className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 ring-2 ring-th-canvas"
                title="A new version is available. Open Settings to download it."
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
