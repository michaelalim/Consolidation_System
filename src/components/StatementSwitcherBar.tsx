import React from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { STATEMENT_CARDS } from './SidebarNav';
import { TipsButton } from './TipsButton';

interface StatementSwitcherBarProps {
  selectedStatement: FinancialStatementType;
  onSelectStatement: (stmt: FinancialStatementType) => void;
}

export const StatementSwitcherBar: React.FC<StatementSwitcherBarProps> = ({
  selectedStatement,
  onSelectStatement,
}) => {
  return (
    <section
      aria-label="Financial Reports selector"
      className="@container civic-card p-3.5 sm:p-4 no-print transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-th-border">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-th-accent-soft text-th-accent-text flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-4 h-4" />
          </span>
          <h2 className="font-display text-sm sm:text-base font-bold tracking-wide uppercase text-th-text">
            Financial Reports
          </h2>
          <TipsButton heading="About the 5 Financial Reports">
            <p>
              Select which official DepEd / COA financial report you want to edit or view:
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>SFP — Balance Sheet:</strong> Assets, Liabilities &amp; Net Assets/Equity</li>
              <li><strong>SFPerf — Income &amp; Expenses:</strong> Revenue, Expenses &amp; Surplus/Deficit</li>
              <li><strong>SCF — Cash Flows:</strong> Cash received and paid during the year</li>
              <li><strong>SCNAE — Net Assets / Equity:</strong> Beginning balance to ending equity</li>
              <li><strong>SCBAA — Budget vs. Actual:</strong> Original, final, and actual amounts</li>
            </ul>
          </TipsButton>
        </div>
        <span className="hidden @lg:inline text-xs font-semibold text-th-muted">
          Click a report to switch
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Financial statements"
        className="grid grid-cols-1 @sm:grid-cols-2 @2xl:grid-cols-3 @5xl:grid-cols-5 gap-2.5"
      >
        {STATEMENT_CARDS.map((stmt) => {
          const isSelected = selectedStatement === stmt.id;
          return (
            <button
              key={stmt.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectStatement(stmt.id)}
              className={`group relative px-3.5 py-3 rounded-xl text-left transition-all cursor-pointer border ${
                isSelected
                  ? 'bg-th-accent text-th-accent-fg border-th-accent shadow-md'
                  : 'bg-th-subtle/60 text-th-text border-th-border hover:bg-th-subtle-hover hover:border-th-border-strong'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md ${
                    isSelected
                      ? 'bg-white/20 text-th-accent-fg'
                      : 'bg-th-surface text-th-accent-text border border-th-border'
                  }`}
                >
                  {stmt.shortCode}
                </span>
                {isSelected && (
                  <span className="text-[11px] font-bold opacity-90">Active</span>
                )}
              </div>
              <div className="text-sm font-bold leading-snug truncate">
                {stmt.friendlyTitle}
              </div>
              <div
                className={`text-xs truncate mt-0.5 ${
                  isSelected ? 'text-th-accent-fg/85' : 'text-th-muted'
                }`}
              >
                {stmt.officialTitle}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
