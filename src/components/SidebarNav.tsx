import React from 'react';
import {
  PenSquare,
  FileText,
  Building2,
  Table2,
  Sun,
  Moon,
  X,
  Info,
} from 'lucide-react';
import { ActiveTab } from './Navbar';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { useTheme } from '../context/ThemeContext';
import { TextScaleMode } from '../types/theme';
import { PWAInstallButton } from './PWAInstallButton';

export const STATEMENT_CARDS: {
  id: FinancialStatementType;
  shortCode: string;
  friendlyTitle: string;
  officialTitle: string;
}[] = [
  {
    id: 'position',
    shortCode: 'SFP',
    friendlyTitle: 'Balance Sheet',
    officialTitle: 'Financial Position',
  },
  {
    id: 'performance',
    shortCode: 'SFPerf',
    friendlyTitle: 'Income & Expenses',
    officialTitle: 'Financial Performance',
  },
  {
    id: 'cash_flows',
    shortCode: 'SCF',
    friendlyTitle: 'Cash Flows',
    officialTitle: 'Cash Receipts & Outflows',
  },
  {
    id: 'net_assets',
    shortCode: 'SCNAE',
    friendlyTitle: 'Net Assets / Equity',
    officialTitle: 'Changes in Net Assets',
  },
  {
    id: 'budget_comparison',
    shortCode: 'SCBAA',
    friendlyTitle: 'Budget vs. Actual',
    officialTitle: 'Budget Comparison',
  },
];

interface SidebarNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'entry', label: 'Encode & Upload Data', icon: PenSquare },
  { id: 'divisional', label: 'Single Office Report', icon: FileText },
  { id: 'consolidated', label: 'Region VI Consolidated', icon: Building2 },
  { id: 'matrix', label: 'Compare Offices Table', icon: Table2 },
];

const TEXT_SCALE_OPTIONS: { id: TextScaleMode; label: string; title: string }[] = [
  { id: 'small', label: 'A-', title: 'Small text size' },
  { id: 'standard', label: 'A', title: 'Standard text size' },
  { id: 'large', label: 'A+', title: 'Large text size (recommended)' },
  { id: 'xlarge', label: 'A++', title: 'Extra large text size' },
];

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onTabChange,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { isDark, setMode, textScale, setTextScale } = useTheme();

  const sidebarBody = (
    <div className="flex flex-col h-full bg-th-primary text-th-primary-fg border-r border-white/10 select-none">
      {/* Institutional Brand Header */}
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => {
            onTabChange('entry');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left cursor-pointer group min-w-0"
        >
          <img
            src="/deped-logo.svg"
            alt="Department of Education Seal"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full bg-white p-0.5 object-contain shrink-0 shadow-xs"
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-th-primary-fg leading-tight truncate">
              DepEd Region VI
            </div>
            <div className="text-[11px] text-th-primary-fg/70 truncate">
              Financial Statements
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-lg text-th-primary-fg/75 hover:text-th-primary-fg hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Workspace Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <nav className="space-y-1" aria-label="Main workspace tasks">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  onCloseMobile();
                }}
                className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-left flex items-center gap-3 transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-th-accent text-th-accent-fg shadow-xs'
                    : 'text-th-primary-fg/85 hover:bg-white/10 hover:text-th-primary-fg'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-th-accent-fg' : 'text-th-primary-fg/70'
                  }`}
                />
                <span className="text-[13px] font-semibold leading-snug truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Readability & Theme Comfort Footer */}
      <div className="p-3.5 border-t border-white/10 bg-black/15 space-y-3">
        <div>
          <div className="text-[11px] font-semibold text-th-primary-fg/65 mb-1.5">
            Appearance
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-black/25 border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('light')}
              className={`min-h-[34px] px-2 py-1 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                !isDark
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-th-primary-fg/75 hover:text-th-primary-fg'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('dark')}
              className={`min-h-[34px] px-2 py-1 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                isDark
                  ? 'bg-th-accent text-th-accent-fg shadow-2xs'
                  : 'text-th-primary-fg/75 hover:text-th-primary-fg'
              }`}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-semibold text-th-primary-fg/65 mb-1.5">
            Text Size
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 bg-black/25 border border-white/10 rounded-lg">
            {TEXT_SCALE_OPTIONS.map((opt) => {
              const active = textScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextScale(opt.id)}
                  title={opt.title}
                  className={`min-h-[32px] rounded-md text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-th-accent text-th-accent-fg shadow-2xs'
                      : 'text-th-primary-fg/75 hover:text-th-primary-fg hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* About & User Guide + Desktop App Installer */}
        <div className="pt-2 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={() => {
              onTabChange('about');
              onCloseMobile();
            }}
            className={`w-full min-h-[38px] px-3 py-1.5 rounded-lg text-left flex items-center gap-2.5 transition-colors duration-150 cursor-pointer ${
              activeTab === 'about'
                ? 'bg-th-accent text-th-accent-fg shadow-xs'
                : 'text-th-primary-fg/85 hover:bg-white/10 hover:text-th-primary-fg'
            }`}
          >
            <Info
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'about' ? 'text-th-accent-fg' : 'text-th-primary-fg/75'
              }`}
            />
            <span className="text-xs font-semibold leading-snug truncate">
              About &amp; User Guide
            </span>
          </button>

          <PWAInstallButton />
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Command Rail */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print z-30">
        {sidebarBody}
      </aside>

      {/* Mobile / Tablet Slide-over Navigation Drawer */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-2xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
};
