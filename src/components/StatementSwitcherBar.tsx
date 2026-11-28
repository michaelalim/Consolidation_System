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
        className="flex-1 grid grid-cols-1 @sm:grid-cols-2 @2xl:grid-cols-3 @5xl:grid-cols-5 gap-1"
      >
        {STATEMENT_CARDS.map((stmt) => {
          const isSelected = selectedStatement === stmt.id;
          return (
            <button
              key={stmt.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              title={stmt.officialTitle}
              onClick={() => onSelectStatement(stmt.id)}
              className={`px-3 py-2 rounded-lg text-left transition-colors duration-150 cursor-pointer flex items-baseline justify-between gap-2 ${
                isSelected
                  ? 'bg-th-primary text-th-primary-fg shadow-xs'
                  : 'text-th-text hover:bg-th-subtle'
              }`}
            >
              <span className="text-[13px] font-bold leading-snug truncate">
                {stmt.friendlyTitle}
              </span>
              <span
                className={`font-mono text-[11px] font-semibold shrink-0 ${
                  isSelected ? 'text-th-primary-fg/80' : 'text-th-muted'
                }`}
              >
                {stmt.shortCode}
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
