import React from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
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
              className={`${IS_FUNDS_APP ? 'min-h-[48px] @lg:min-h-[56px] py-2' : 'min-h-[44px] py-1.5'} px-3 @lg:px-3.5 rounded-lg text-left transition-colors duration-150 cursor-pointer flex flex-col justify-center border ${
                isSelected
                  ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                  : 'text-th-text border-transparent hover:bg-th-subtle hover:border-th-border'
              }`}
            >
              <span className="text-sm @lg:text-[0.95rem] font-bold leading-snug">
                {stmt.friendlyTitle}
              </span>
              <span
                className={`hidden ${IS_FUNDS_APP ? '@lg:block' : ''} text-xs leading-snug mt-0.5 ${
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
          <p>Click a report to view or type in its amounts:</p>
          <ul className="list-disc pl-4 space-y-1">
            <li><strong>Balance Sheet</strong> (Statement of Financial Position): {tw('what the office owns and owes on December 31')}</li>
            <li><strong>Income &amp; Expenses</strong> (Statement of Financial Performance): income, expenses and the surplus or deficit for the year</li>
            <li><strong>Cash Flows</strong> (Statement of Cash Flows): cash received and paid during the year</li>
            <li><strong>Net Assets / Equity</strong> (Statement of Changes in Net Assets/Equity): January 1 balance to December 31 balance</li>
            <li><strong>Budget vs. Actual</strong> (Statement of Comparison of Budget and Actual Amounts): original budget, final budget and actual amounts</li>
          </ul>
          <p className="pt-2 border-t border-th-border">
            The first three can be shown as a <strong>Detailed Report</strong> or a <strong>Condensed Summary</strong>.
          </p>
        </TipsButton>
      </div>
    </section>
  );
};
