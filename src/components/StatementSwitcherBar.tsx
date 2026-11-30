import React from 'react';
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
      className="@container civic-card p-1.5 sm:p-2 no-print transition-colors flex items-center gap-2"
    >
      <div
        role="tablist"
        aria-label="Financial statements"
        className="flex-1 grid grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-5 gap-1.5"
      >
        {STATEMENT_CARDS.map((stmt) => {
          const isSelected = selectedStatement === stmt.id;
          return (
            <button
              key={stmt.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              title={`${stmt.officialTitle} (${stmt.shortCode})`}
              onClick={() => onSelectStatement(stmt.id)}
              className={`min-h-[48px] @lg:min-h-[56px] px-3 @lg:px-3.5 py-2 rounded-lg text-left transition-colors duration-150 cursor-pointer flex flex-col justify-center border ${
                isSelected
                  ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                  : 'text-th-text border-transparent hover:bg-th-subtle hover:border-th-border'
              }`}
            >
              <span className="text-sm @lg:text-[0.95rem] font-bold leading-snug">
                {stmt.friendlyTitle}
              </span>
              <span
                className={`hidden @lg:block text-xs leading-snug mt-0.5 ${
                  isSelected ? 'text-th-primary-fg/80 dark:text-th-accent-fg/80' : 'text-th-muted'
                }`}
              >
                {stmt.officialTitle}
              </span>
            </button>
          );
        })}
      </div>

      <div className="shrink-0 pr-0.5 hidden sm:block">
        <TipsButton heading="About the 5 Financial Reports">
          <p>Select which official DepEd / COA financial report to view or encode:</p>
          <ul className="list-disc pl-4 space-y-1">
            <li><strong>SFP — Balance Sheet:</strong> Assets, Liabilities &amp; Net Assets/Equity</li>
            <li><strong>SFPerf — Income &amp; Expenses:</strong> Revenue, Expenses &amp; Surplus/Deficit</li>
            <li><strong>SCF — Cash Flows:</strong> Cash received and paid during the year</li>
            <li><strong>SCNAE — Net Assets / Equity:</strong> Beginning balance to ending equity</li>
            <li><strong>SCBAA — Budget vs. Actual:</strong> Original, final, and actual amounts</li>
          </ul>
        </TipsButton>
      </div>
    </section>
  );
};
