import React, { useMemo } from 'react';
import { ArrowRight, StickyNote } from 'lucide-react';
import { W, tw } from '../appVariant';
import type { Division, LineItemDefinition } from '../types/fs';
import type { FinancialStatementType } from './FinancialStatementSidebar';
import { STATEMENT_CARDS } from './SidebarNav';
import { CONSOLIDATED_SCOPE, saveLineNote, useAllLineNotes } from '../utils/lineNotes';

/**
 * One list of every note on an account: which office (or the consolidated report), which year,
 * which account, and the note. "Open" goes to that report.
 */
interface Props {
  divisions: Division[];
  lineItems: LineItemDefinition[];
  onOpen: (scope: string, year: string, statement: FinancialStatementType) => void;
}

export const NotesView: React.FC<Props> = ({ divisions, lineItems, onOpen }) => {
  const all = useAllLineNotes();

  const rows = useMemo(() => {
    const itemById = new Map(lineItems.map((i) => [i.id, i]));
    const officeOrder = new Map(divisions.map((d, i) => [d.id, i]));
    const officeName = (scope: string) =>
      scope === CONSOLIDATED_SCOPE ? W.consolidated : divisions.find((d) => d.id === scope)?.name || tw('Removed office');
    const list = Object.entries(all).flatMap(([year, scopes]) =>
      Object.entries(scopes).flatMap(([scope, notes]) =>
        Object.entries(notes).map(([itemId, note]) => {
          const item = itemById.get(itemId);
          return {
            key: `${year}|${scope}|${itemId}`,
            year,
            scope,
            office: officeName(scope),
            account: item?.name || (note.account ? `${note.account} (account removed)` : 'Removed account'),
            removed: !item,
            itemId,
            statement: (item?.statementType || 'position') as FinancialStatementType,
            order: item?.order ?? 0,
            text: note.text,
          };
        })
      )
    );
    // Newest year first; then the consolidated report, then offices in their usual order
    const rank = (scope: string) => (scope === CONSOLIDATED_SCOPE ? -1 : officeOrder.get(scope) ?? 9999);
    return list.sort(
      (a, b) => b.year.localeCompare(a.year) || rank(a.scope) - rank(b.scope) || a.order - b.order
    );
  }, [all, divisions, lineItems]);

  const statementName = (s: FinancialStatementType) => STATEMENT_CARDS.find((c) => c.id === s)?.friendlyTitle || s;

  if (rows.length === 0) {
    return (
      <div className="civic-card p-8 flex flex-col items-center gap-3 text-center">
        <StickyNote className="w-8 h-8 text-th-muted" />
        <p className="text-base font-bold text-th-text">No notes yet.</p>
        <p className="text-sm text-th-muted">
          On a report, point at an account and click the small note button beside its name.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="px-1 text-base text-th-muted">
        <strong className="text-th-text">{rows.length}</strong> {rows.length === 1 ? 'note' : 'notes'}, newest year first.
      </p>
      <div className="bg-th-surface border border-th-border rounded-2xl overflow-x-auto">
        <table className="app-table w-full min-w-[760px]">
          <thead>
            <tr>
              <th className="text-left">{W.Unit}</th>
              <th className="text-left">Year</th>
              <th className="text-left">Account</th>
              <th className="text-left">Note</th>
              <th className="text-right">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="font-semibold text-th-text">{r.office}</td>
                <td className="whitespace-nowrap">FY {r.year}</td>
                <td>
                  <span className="block font-semibold text-th-text">{r.account}</span>
                  <span className="block text-sm text-th-muted">{statementName(r.statement)}</span>
                </td>
                <td className="whitespace-pre-wrap">{r.text}</td>
                <td className="text-right">
                  {r.removed ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete this note? Its account was removed, so it is not shown on any report.'))
                          saveLineNote(r.year, r.scope, r.itemId, '');
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg font-sans text-sm font-bold text-red-700 dark:text-red-400 hover:bg-th-subtle cursor-pointer whitespace-nowrap"
                    >
                      Delete note
                    </button>
                  ) : (
                  <button
                    type="button"
                    onClick={() => onOpen(r.scope, r.year, r.statement)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg font-sans text-sm font-bold text-th-accent-text hover:bg-th-subtle cursor-pointer whitespace-nowrap"
                  >
                    Open report <ArrowRight className="w-4 h-4" />
                  </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
