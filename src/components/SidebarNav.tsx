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
  BookOpen,
  Settings,
  Download,
  ClipboardCheck,
  TrendingUp,
} from 'lucide-react';
import { ActiveTab } from './Navbar';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { useTheme } from '../context/ThemeContext';
import { setEasyView, useEasyView } from '../utils/easyView';
import { TextScaleMode } from '../types/theme';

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

/**
 * Plain-language title + one-line explanation for every page. Shared by the
 * sidebar and the page header so the wording is always identical.
 */
export const PAGE_INFO: Record<
  ActiveTab,
  { label: string; description: string; icon: React.ComponentType<{ className?: string }> }
> = {
  entry: {
    label: 'Encode & Upload Data',
    description: 'Type amounts or upload Excel',
    icon: PenSquare,
  },
  divisional: {
    label: 'Single Office Report',
    description: "One office's statements",
    icon: FileText,
  },
  consolidated: {
    label: 'Region VI Consolidated',
    description: 'All offices added together',
    icon: Building2,
  },
  matrix: {
    label: 'Compare Offices Table',
    description: 'See every office side by side',
    icon: Table2,
  },
  status: {
    label: 'Status Board',
    description: 'Which offices are done',
    icon: ClipboardCheck,
  },
  changes: {
    label: 'Year-to-Year Check',
    description: 'Big changes from last year',
    icon: TrendingUp,
  },
  options: {
    label: 'Settings',
    description: 'Offices, accounts and data',
    icon: Settings,
  },
  install: {
    label: 'How to Install',
    description: 'Put the app on a Windows computer',
    icon: Download,
  },
  about: {
    label: 'About & User Guide',
    description: 'How to use this system',
    icon: Info,
  },
};

const NAV_GROUPS: { heading: string; items: ActiveTab[] }[] = [
  { heading: 'Enter data', items: ['entry'] },
  { heading: 'View reports', items: ['divisional', 'consolidated', 'matrix', 'status', 'changes'] },
  { heading: 'Help', items: ['install'] },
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
  const easyView = useEasyView();

  const sidebarBody = (
    <div className="app-rail flex flex-col h-full bg-th-primary text-th-primary-fg border-r border-white/10 select-none">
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
            className="w-10 h-10 rounded-full bg-white p-0.5 object-contain shrink-0 shadow-xs"
          />
          <div className="min-w-0">
            <div className="font-display text-base font-bold text-th-primary-fg leading-tight truncate">
              DepEd Region VI
            </div>
            <div className="text-xs text-th-primary-fg/75 truncate">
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

      {/* Scrollable Workspace Navigation, grouped by what the user wants to do */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <nav className="space-y-5" aria-label="Main workspace tasks" data-tour="menu">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <div className="ridge-label px-3 mb-1.5 text-th-primary-fg/55">
                {group.heading}
              </div>
              <ul className="space-y-1">
                {group.items.map((id) => {
                  const item = PAGE_INFO[id];
                  const Icon = item.icon;
                  const isActive = activeTab === id;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onTabChange(id);
                          onCloseMobile();
                        }}
                        className={`w-full min-h-[52px] px-3 py-2 rounded-lg text-left flex items-center gap-3 transition-colors duration-150 cursor-pointer ${
                          isActive
                            ? 'bg-th-accent text-th-accent-fg shadow-xs'
                            : 'text-th-primary-fg hover:bg-white/10'
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 shrink-0 ${
                            isActive ? 'text-th-accent-fg' : 'text-th-primary-fg/75'
                          }`}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-snug">
                            {item.label}
                          </span>
                          <span
                            className={`block text-xs leading-snug mt-0.5 ${
                              isActive ? 'text-th-accent-fg/85' : 'text-th-primary-fg/65'
                            }`}
                          >
                            {item.description}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Readability & Theme Comfort Footer */}
      <div className="p-3.5 border-t border-white/10 bg-black/15 space-y-3">
        <div>
          <div className="ridge-label text-th-primary-fg/60 mb-1.5">
            Appearance
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-black/25 border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('light')}
              className={`min-h-[38px] px-2 py-1 rounded-md text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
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
              className={`min-h-[38px] px-2 py-1 rounded-md text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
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
          <div className="ridge-label text-th-primary-fg/60 mb-1.5">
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
                  className={`min-h-[38px] rounded-md text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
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
          <label
            title="Stronger contrast, bigger buttons and boxes, thick outlines, no animations"
            className="mt-2 flex items-center gap-2.5 min-h-[40px] px-2.5 rounded-lg bg-black/25 border border-white/10 text-sm font-bold text-th-primary-fg cursor-pointer select-none"
          >
            <input
              type="checkbox"
              checked={easyView}
              onChange={(e) => setEasyView(e.target.checked)}
              className="w-[18px] h-[18px] shrink-0 cursor-pointer accent-th-accent"
            />
            Easy view
            <span className="ml-auto text-xs font-semibold text-th-primary-fg/60">bigger, clearer</span>
          </label>
        </div>

        {/* User guide, always within reach */}
        <div className="pt-2 border-t border-white/10">
          <button
            type="button"
            aria-current={activeTab === 'about' ? 'page' : undefined}
            onClick={() => {
              onTabChange('about');
              onCloseMobile();
            }}
            className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-left flex items-center gap-2.5 transition-colors duration-150 cursor-pointer ${
              activeTab === 'about'
                ? 'bg-th-accent text-th-accent-fg shadow-xs'
                : 'text-th-primary-fg/90 hover:bg-white/10 hover:text-th-primary-fg'
            }`}
          >
            <BookOpen className={`w-5 h-5 shrink-0 ${activeTab === 'about' ? 'text-th-accent-fg' : 'text-th-primary-fg/75'}`} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-snug">About &amp; User Guide</span>
              <span className={`block text-xs leading-snug ${activeTab === 'about' ? 'text-th-accent-fg/85' : 'text-th-primary-fg/65'}`}>
                Picture steps for using the app
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Command Rail */}
      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen no-print z-30">
        {sidebarBody}
      </aside>

      {/* Mobile / Tablet Slide-over Navigation Drawer */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-2xs anim-overlay"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl anim-drawer">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
};
