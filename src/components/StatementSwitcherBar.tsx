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
      className="@container civic-card p-2.5 sm:p-3 no-print transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 mb-2 border-b border-th-border/80">
        <div className="flex items-center gap-2 min-w-0">
          <FileSpreadsheet className="w-4 h-4 text-th-accent-text shrink-0" />
          <h2 className="font-display text-xs sm:text-sm font-bold tracking-wide text-th-text">
            Financial Statements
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
        <span className="hidden @lg:inline text-xs font-medium text-th-muted">
          Select a report to view or encode
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Financial statements"
        className="grid grid-cols-1 @sm:grid-cols-2 @2xl:grid-cols-3 @5xl:grid-cols-5 gap-1.5"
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
              className={`px-3 py-2 rounded-lg text-left transition-colors duration-150 cursor-pointer ${
                isSelected
                  ? 'bg-th-primary text-th-primary-fg shadow-xs'
                  : 'text-th-text hover:bg-th-subtle'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-bold leading-snug truncate">
                  {stmt.friendlyTitle}
                </span>
                <span
                  className={`font-mono text-[11px] font-bold shrink-0 ${
                    isSelected ? 'text-th-primary-fg/80' : 'text-th-accent-text'
                  }`}
                >
                  {stmt.shortCode}
                </span>
              </div>
              <div
                className={`text-[11px] truncate mt-0.5 ${
                  isSelected ? 'text-th-primary-fg/75' : 'text-th-muted'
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
