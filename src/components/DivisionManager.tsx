import React, { useState } from 'react';
import { Division } from '../types/fs';
import { Plus, Trash2, Building2, CheckCircle2 } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { TipsButton } from './TipsButton';
import { IS_FUNDS_APP } from '../appVariant';
import { INITIAL_DIVISIONS } from '../data/defaultDivisions';

// Wording for this app: Schools Division Offices (region app) or the Regional Office's funds.
const T = IS_FUNDS_APP
  ? {
      heading: 'Funds of Regional Office VI',
      tipsHeading: 'Funds',
      tips: 'The funds of Regional Office VI whose statements are added together on Regional Office Consolidated. Confirmation is required before adding or deleting a fund.',
      addTitle: 'Add New Fund',
      placeholder: 'Enter fund name (for example Special Account)',
      addButton: 'Add Fund',
      listTitle: 'Registered Funds',
      one: 'fund',
      One: 'Fund',
      list: 'funds list',
    }
  : {
      heading: 'Schools Division Offices & Regional Management',
      tipsHeading: 'Offices Management',
      tips: 'Manage reporting divisions for Region VI Western Visayas. Confirmation is required before adding or deleting any division.',
      addTitle: 'Add New Division',
      placeholder: 'Enter schools division name',
      addButton: 'Add Division',
      listTitle: 'Registered Divisions',
      one: 'division',
      One: 'Division',
      list: 'reporting divisions list',
    };
const DEFAULT_NAMES = INITIAL_DIVISIONS.map((d) => d.name).join(', ');

interface DivisionManagerProps {
  divisions: Division[];
  onAddDivision: (name: string) => void;
  onDeleteDivision: (id: string) => void;
  onResetDefaults: () => void;
}

export const DivisionManager: React.FC<DivisionManagerProps> = ({
  divisions,
  onAddDivision,
  onDeleteDivision,
  onResetDefaults,
}) => {
  const [newDivisionName, setNewDivisionName] = useState('');
  
  // Modal confirmation states
  const [isAddConfirmOpen, setIsAddConfirmOpen] = useState(false);
  const [divisionToDelete, setDivisionToDelete] = useState<Division | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const handleInitiateAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDivisionName.trim();
    if (!trimmed) return;
    setIsAddConfirmOpen(true);
  };

  const handleConfirmAdd = () => {
    if (newDivisionName.trim()) {
      onAddDivision(newDivisionName.trim());
      setNewDivisionName('');
    }
    setIsAddConfirmOpen(false);
  };

  const handleInitiateDelete = (division: Division) => {
    setDivisionToDelete(division);
  };

  const handleConfirmDelete = () => {
    if (divisionToDelete) {
      onDeleteDivision(divisionToDelete.id);
      setDivisionToDelete(null);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="mb-2">
        <h2 className="text-xl sm:text-2xl font-bold text-th-text flex items-center gap-2.5 flex-wrap">
          <span>{T.heading}</span>
          <TipsButton heading={T.tipsHeading}>
            <p>
              {T.tips}
            </p>
          </TipsButton>
        </h2>
      </div>

      {/* Add Division Card */}
      <div className="civic-card p-6 transition-colors">
        <h3 className="text-lg font-bold text-th-text mb-4 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-th-muted" />
          {T.addTitle}
        </h3>
        <form onSubmit={handleInitiateAdd} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newDivisionName}
            onChange={(e) => setNewDivisionName(e.target.value)}
            placeholder={T.placeholder}
            className="flex-1 px-4 py-2.5 text-sm bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
          />
          <button
            type="submit"
            disabled={!newDivisionName.trim()}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {T.addButton}
          </button>
        </form>
      </div>

      {/* Existing Divisions List */}
      <div className="civic-card overflow-hidden transition-colors">
        <div className="px-4 sm:px-6 py-4 border-b border-th-border bg-th-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-bold text-th-text">{T.listTitle}</span>
            <span className="text-sm font-medium text-th-muted">({divisions.length} total)</span>
          </div>
          <button
            onClick={() => setIsResetConfirmOpen(true)}
            className="text-sm font-semibold text-th-muted hover:text-th-text transition-colors cursor-pointer"
          >
            Reset to the default {INITIAL_DIVISIONS.length} {T.one}s
          </button>
        </div>

        <div className="divide-y divide-th-border">
          {divisions.map((division, idx) => (
            <div
              key={division.id}
              className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-th-subtle transition-colors"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 flex-1">
                <span className="text-sm font-mono font-semibold text-th-muted w-7 shrink-0">
                  {(idx + 1).toString().padStart(2, '0')}
                </span>
                <span className="text-base font-semibold text-th-text break-words min-w-0">
                  {division.name}
                </span>
                {division.id === 'ro-vi' && (
                  <span className="text-xs text-th-text bg-th-subtle border border-th-border-strong px-2.5 py-0.5 rounded-md font-bold inline-flex items-center gap-1 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-th-muted shrink-0" /> Regional Office
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleInitiateDelete(division)}
                  className="p-1.5 text-th-muted hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors cursor-pointer"
                  title={`Delete ${division.name}`}
                  aria-label={`Delete ${division.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmation Modal for Adding Division */}
      <ConfirmModal
        isOpen={isAddConfirmOpen}
        title={`Add New ${T.One}?`}
        message={`Are you sure you want to add "${newDivisionName.trim()}" to the ${T.list}? It will become selectable for entering financial statements across all years.`}
        confirmLabel={`Yes, Add ${T.One}`}
        cancelLabel="Cancel"
        variant="primary"
        onConfirm={handleConfirmAdd}
        onCancel={() => setIsAddConfirmOpen(false)}
      />

      {/* Confirmation Modal for Deleting Division */}
      <ConfirmModal
        isOpen={divisionToDelete !== null}
        title={`Delete ${T.One}?`}
        message={`Are you sure you want to delete "${divisionToDelete?.name}"? Deleting this ${T.one} will remove it from future reporting and remove its financial data from consolidated reports.`}
        confirmLabel={`Yes, Delete ${T.One}`}
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDivisionToDelete(null)}
      />

      {/* Confirmation Modal for Resetting to Defaults */}
      <ConfirmModal
        isOpen={isResetConfirmOpen}
        title="Reset to the default list?"
        message={`Are you sure you want to reset the list back to the standard ${INITIAL_DIVISIONS.length} (${DEFAULT_NAMES})?`}
        confirmLabel="Yes, Reset List"
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={() => {
          onResetDefaults();
          setIsResetConfirmOpen(false);
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
};
