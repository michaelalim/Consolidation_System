import React from 'react';
import {
  PenSquare,
  FileText,
  Building2,
  Table2,
  Settings,
  Sun,
  Moon,
  X,
  CheckCircle2,
  AlertTriangle,
  Scale,
} from 'lucide-react';
import { ActiveTab } from './Navbar';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { useTheme } from '../context/ThemeContext';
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
  isBalanced: boolean;
  failedChecksCount: number;
  passedChecksCount: number;
  totalChecksCount: number;
  onOpenAudit: () => void;
}

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'entry',
    label: 'Encode & Upload Data',
    hint: 'Enter balances or import Excel',
    icon: PenSquare,
  },
  {
    id: 'divisional',
    label: 'Single Office Report',
    hint: 'Inspect & print one division',
    icon: FileText,
  },
  {
    id: 'consolidated',
    label: 'Region VI Consolidated',
    hint: 'All divisions combined total',
    icon: Building2,
  },
  {
    id: 'matrix',
    label: 'Compare Offices Table',
    hint: 'Side-by-side matrix by office',
    icon: Table2,
  },
  {
    id: 'options',
    label: 'Data, Offices & Display',
    hint: 'Data bank, accounts & text size',
    icon: Settings,
  },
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
  isBalanced,
  failedChecksCount,
  passedChecksCount,
  totalChecksCount,
  onOpenAudit,
}) => {
  const { isDark, setMode, textScale, setTextScale } = useTheme();

  const sidebarBody = (
    <div className="flex flex-col h-full bg-th-primary text-th-primary-fg border-r border-white/10 select-none">
      {/* Institutional Brand Header */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            onTabChange('entry');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left cursor-pointer group min-w-0"
        >
          <div className="w-11 h-11 rounded-xl bg-th-accent text-th-accent-fg flex items-center justify-center font-display font-bold text-base tracking-wide shrink-0 shadow-sm">
            RO6
          </div>
          <div className="min-w-0">
            <div className="font-display text-lg font-bold text-th-primary-fg leading-tight truncate">
              DepEd Region VI
            </div>
            <div className="text-xs font-medium text-th-primary-fg/70 truncate">
              Financial Statement System
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2.5 rounded-xl text-th-primary-fg/75 hover:text-th-primary-fg hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Workspace Actions */}
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        <div>
          <div className="px-3 pb-2.5 text-[11px] font-bold uppercase tracking-widest text-th-primary-fg/60">
            Workspace Tasks
          </div>
          <nav className="space-y-1.5" aria-label="Main workspace tasks">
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
                  className={`w-full min-h-[54px] px-3 py-2.5 rounded-xl text-left flex items-center gap-3 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-th-accent text-th-accent-fg shadow-md'
                      : 'text-th-primary-fg/90 hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-th-accent-fg'
                        : 'bg-white/10 text-th-primary-fg/80'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold leading-snug truncate">
                      {item.label}
                    </span>
                    <span
                      className={`block text-xs truncate ${
                        isActive ? 'text-th-accent-fg/85' : 'text-th-primary-fg/65'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Audit Check Summary Card */}
        <div className="pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              onOpenAudit();
              onCloseMobile();
            }}
            className={`w-full p-3.5 rounded-xl text-left border transition-colors cursor-pointer flex items-start gap-3 ${
              isBalanced
                ? 'bg-white/8 border-white/15 hover:bg-white/14'
                : 'bg-amber-500/20 border-amber-400/50 hover:bg-amber-500/30'
            }`}
          >
            {isBalanced ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-th-primary-fg flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <span>Audit Checks</span>
              </div>
              <div className="text-xs text-th-primary-fg/80 mt-0.5 leading-snug">
                {isBalanced
                  ? `All ${passedChecksCount}/${totalChecksCount} checks match`
                  : `${failedChecksCount} check${failedChecksCount === 1 ? '' : 's'} need review`}
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Bottom Readability & Theme Comfort Footer */}
      <div className="p-4 border-t border-white/10 bg-black/15 space-y-3">
        {/* Light / Dark Toggle */}
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-th-primary-fg/65 mb-1.5">
            Screen Brightness
          </div>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-black/25 border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('light')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                !isDark
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-th-primary-fg/75 hover:text-th-primary-fg'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('dark')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                isDark
                  ? 'bg-th-accent text-th-accent-fg shadow-xs'
                  : 'text-th-primary-fg/75 hover:text-th-primary-fg'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        {/* Text Size Stepper */}
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-th-primary-fg/65 mb-1.5">
            Text Size
          </div>
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-black/25 border border-white/10 rounded-xl">
            {TEXT_SCALE_OPTIONS.map((opt) => {
              const active = textScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextScale(opt.id)}
                  title={opt.title}
                  className={`min-h-[36px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-th-accent text-th-accent-fg shadow-xs'
                      : 'text-th-primary-fg/75 hover:text-th-primary-fg hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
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
            className="fixed inset-0 bg-black/60 backdrop-blur-2xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-80 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
};
