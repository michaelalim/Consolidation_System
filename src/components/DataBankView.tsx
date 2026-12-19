import React, { useState, useMemo } from 'react';
import { tw } from '../appVariant';
import { Division, LineItemDefinition, FinancialDataStore } from '../types/fs';
import { calculateReport } from '../utils/calculations';
import { formatAccounting, parseNumberInput } from '../utils/formatters';
import { getComparativeYear, YEAR_RANGE } from '../utils/yearUtils';
import { TipsButton } from './TipsButton';
import { ConfirmModal } from './ConfirmModal';
import { Search, Database, Download, Edit3, Check, Filter, Trash2, X } from 'lucide-react';

interface DataBankViewProps {
  divisions: Division[];
  lineItems: LineItemDefinition[];
  selectedYear: string;
  onSelectYear: (year: string) => void;
  dataStore: FinancialDataStore;
  onSaveAmount: (year: string, divisionId: string, lineItemId: string, amount: number) => void;
  /** Asks to delete every saved amount (all offices, all years). */
  onDeleteAll: () => void;
  /** Removes one office's saved amounts for one year. */
  onClearOfficeYear?: (year: string, officeId: string) => void;
}

export const DataBankView: React.FC<DataBankViewProps> = ({
  divisions,
  lineItems,
  selectedYear,
  onSelectYear,
  dataStore,
  onSaveAmount,
  onDeleteAll,
  onClearOfficeYear,
}) => {
  const [confirmClearOffice, setConfirmClearOffice] = useState(false);
  const [selectedDivisionFilter, setSelectedDivisionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedClassificationFilter, setSelectedClassificationFilter] = useState<string>('all');

  // Inline editing state in data bank
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDivisionId, setEditDivisionId] = useState<string>('ro-vi');
  const [editAmountStr, setEditAmountStr] = useState<string>('');

  const priorYear = getComparativeYear(selectedYear);

  // Active division or undefined for consolidated
  const activeDivId = selectedDivisionFilter === 'all' ? undefined : selectedDivisionFilter;

  // Calculate reports for selected year and comparative prior year
  const reportCurrent = useMemo(() => {
    return calculateReport(lineItems, dataStore, selectedYear, activeDivId);
  }, [lineItems, dataStore, selectedYear, activeDivId]);

  const reportPrior = useMemo(() => {
    return calculateReport(lineItems, dataStore, priorYear, activeDivId);
  }, [lineItems, dataStore, priorYear, activeDivId]);

  // Find banked items matching search and filters
  const filteredBankedItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const qAlpha = q.replace(/[^a-z0-9]/g, '');
    return lineItems.filter((item) => {
      const uacsLower = (item.uacs || '').toLowerCase();
      const uacsAlpha = uacsLower.replace(/[^a-z0-9]/g, '');
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.subgroup && item.subgroup.toLowerCase().includes(q)) ||
        (uacsLower && (uacsLower.includes(q) || (qAlpha !== '' && uacsAlpha.includes(qAlpha))));

      const matchesClass =
        selectedClassificationFilter === 'all' || item.subsection === selectedClassificationFilter;

      return matchesSearch && matchesClass;
    });
  }, [lineItems, searchQuery, selectedClassificationFilter]);

  const handleStartEdit = (item: LineItemDefinition) => {
    setEditingItemId(item.id);
    const targetDiv = selectedDivisionFilter === 'all' ? 'ro-vi' : selectedDivisionFilter;
    setEditDivisionId(targetDiv);
    const currentVal =
      (dataStore[selectedYear] && dataStore[selectedYear][targetDiv] && dataStore[selectedYear][targetDiv][item.id]) ||
      0;
    setEditAmountStr(currentVal.toString());
  };

  const handleSaveEdit = (itemId: string) => {
    const num = parseNumberInput(editAmountStr);
    onSaveAmount(selectedYear, editDivisionId, itemId, num);
    setEditingItemId(null);
  };

  const handleExportBankCSV = () => {
    const scopeLabel =
      selectedDivisionFilter === 'all'
        ? tw('Consolidated Region VI')
        : divisions.find((d) => d.id === selectedDivisionFilter)?.name || '';

    const rows = [
      ['Department of Education - Regional Office No. VI'],
      [`Financial Data Bank Ledger - FY ${selectedYear} (Comparative ${priorYear})`],
      [`Reporting Scope: ${scopeLabel}`],
      [],
      [
        'Line Item ID',
        'UACS Code',
        'Account Title',
        'Classification',
        'Group',
        'Subgroup',
        `Balance (${selectedYear})`,
        `Balance (${priorYear})`,
        'Variance',
      ],
    ];

    lineItems.forEach((item) => {
      const curr = reportCurrent.values[item.id] || 0;
      const prior = reportPrior.values[item.id] || 0;
      rows.push([
        item.id,
        `"${item.uacs || ''}"`,
        `"${item.name}"`,
        `"${item.subsection}"`,
        `"${item.group}"`,
        `"${item.subgroup || ''}"`,
        curr.toString(),
        prior.toString(),
        (curr - prior).toString(),
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `DepEd_Data_Bank_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="w-full space-y-6">
      {/* Page Header */}
      <div className="civic-card p-5 sm:p-6 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-4 border-b border-th-border">
          <div className="flex-[1_1_17rem] min-w-[min(100%,17rem)] flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-th-primary text-th-primary-fg border border-th-border-strong shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-th-text flex items-center gap-2.5 flex-wrap">
                <span>Financial Statement Data Bank</span>
                <TipsButton>
                  <p>
                    {tw('Every amount saved in this app, by office and fiscal year.')} Search for an account, change an amount, or click Export Data Bank to keep a copy in Excel.
                  </p>
                </TipsButton>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 min-w-0">
            {/* Division Scope */}
            <div className="flex flex-wrap items-center gap-2 text-sm min-w-0 w-full sm:w-auto">
              <span className="font-bold text-th-text shrink-0">Scope:</span>
              <select
                value={selectedDivisionFilter}
                onChange={(e) => setSelectedDivisionFilter(e.target.value)}
                className="min-w-0 w-full sm:w-auto max-w-full px-3.5 py-2 text-sm font-semibold text-th-text bg-th-input border border-th-border-strong rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
              >
                <option value="all">{tw('Consolidated Region VI (All Divisions)')}</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Year Selector (2024 to the latest listed year) */}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold text-th-text">Fiscal Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => onSelectYear(e.target.value)}
                className="px-3.5 py-2 text-sm font-semibold text-th-text bg-th-input border border-th-border-strong rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
              >
                {YEAR_RANGE.map((yr) => (
                  <option key={yr} value={yr}>
                    FY {yr}
                  </option>
                ))}
              </select>
              <span className="text-th-muted font-mono text-xs sm:text-sm font-semibold">
                (Comp: {priorYear})
              </span>
            </div>

            <button
              onClick={handleExportBankCSV}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover rounded-lg shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export Data Bank</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 min-w-0 w-full">
            <Search className="w-4 h-4 text-th-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search line item by account name, code, or group..."
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-th-muted hover:text-th-text cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
            <Filter className="w-4 h-4 text-th-muted shrink-0" />
            <select
              value={selectedClassificationFilter}
              onChange={(e) => setSelectedClassificationFilter(e.target.value)}
              className="min-w-0 w-full sm:w-auto max-w-full px-3.5 py-2.5 text-sm font-semibold bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
            >
              <option value="all">All Classifications ({lineItems.length})</option>
              <option value="Current Assets">Current Assets</option>
              <option value="Non-Current Assets">Non-Current Assets</option>
              <option value="Current Liabilities">Current Liabilities</option>
              <option value="Net Assets/Equity">Net Assets/Equity</option>
            </select>
          </div>
        </div>
      </div>

      {/* Banked Ledger Table */}
      <div className="bg-th-surface border border-th-border rounded-xl shadow-xs overflow-hidden transition-colors">
        <div className="px-6 py-4 border-b border-th-border bg-th-subtle flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-base font-bold text-th-text">
              Saved amounts
            </span>
            <span className="text-sm font-medium text-th-muted">
              ({filteredBankedItems.length} accounts)
            </span>
            <TipsButton>
              <p>Click the pencil on a row to change that amount.</p>
            </TipsButton>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {onClearOfficeYear && selectedDivisionFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setConfirmClearOffice(true)}
              className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 text-sm font-bold text-th-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong rounded-lg cursor-pointer whitespace-nowrap"
            >
              {tw("Clear this office's")} FY {selectedYear}
            </button>
          )}
          <button
            type="button"
            onClick={onDeleteAll}
            className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 text-sm font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-800 rounded-lg cursor-pointer transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            Delete all data
          </button>
          </div>
          <ConfirmModal
            isOpen={confirmClearOffice}
            title={`Clear ${divisions.find((d) => d.id === selectedDivisionFilter)?.name || tw('this office')}'s FY ${selectedYear}?`}
            message={tw(`This removes every saved amount for this office in FY ${selectedYear}. Other offices and years are not touched.`)}
            confirmLabel="Yes, clear it"
            cancelLabel="Cancel"
            variant="danger"
            onConfirm={() => {
              onClearOfficeYear?.(selectedYear, selectedDivisionFilter);
              setConfirmClearOffice(false);
            }}
            onCancel={() => setConfirmClearOffice(false)}
          />
        </div>

        <div className="overflow-x-auto max-h-[600px]">
          <table className="app-table w-full text-left text-sm border-collapse">
            <thead className="bg-th-table-head text-th-table-head-fg font-bold sticky top-0 z-10 border-b border-th-border text-xs uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 min-w-[260px]">Account Title</th>
                <th className="py-3 px-4 min-w-[150px]">Classification / Group</th>
                <th className="py-3 px-4 text-right min-w-[140px]">FY {selectedYear} Balance</th>
                <th className="py-3 px-4 text-right min-w-[140px]">FY {priorYear} (Comp)</th>
                <th className="py-3 px-4 text-right min-w-[120px]">Change</th>
                <th className="py-3 px-4 text-center min-w-[80px]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-th-border text-th-text">
              {filteredBankedItems.map((item) => {
                const curr = reportCurrent.values[item.id] || 0;
                const prev = reportPrior.values[item.id] || 0;
                const diff = curr - prev;

                return (
                  <tr key={item.id} className="hover:bg-th-subtle transition-colors">
                    <td className="py-3 px-4 font-medium text-th-text">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-sm font-semibold">{item.name}</span>
                        {item.uacs && (
                          <span className="text-xs font-mono text-th-muted">
                            {item.uacs}
                          </span>
                        )}
                        {item.isContra && (
                          <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                            · Contra
                          </span>
                        )}
                      </div>
                      {item.subgroup && (
                        <div className="text-xs text-th-muted mt-0.5">
                          {item.subgroup}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-th-muted">
                      <div className="text-sm font-semibold text-th-text">{item.subsection}</div>
                      <div className="text-xs text-th-muted">{item.group}</div>
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-th-text text-sm">
                      {item.isContra && curr > 0 ? `(${formatAccounting(curr)})` : formatAccounting(curr)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-th-muted text-sm font-medium">
                      {item.isContra && prev > 0 ? `(${formatAccounting(prev)})` : formatAccounting(prev)}
                    </td>

                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums text-sm font-semibold ${
                        diff >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {diff >= 0 ? '+' : ''}
                      {formatAccounting(diff)}
                    </td>

                    <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        className="p-1.5 text-th-text hover:bg-th-subtle-hover rounded-md transition-colors cursor-pointer"
                        title="Edit balance"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Amount Modal for Data Bank */}
      {editingItemId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs anim-overlay">
          <div className="anim-pop w-full max-w-md bg-th-surface rounded-xl shadow-2xl border border-th-border-strong p-6 animate-in fade-in zoom-in-95">
            <h3 className="text-lg font-bold text-th-text mb-1">
              Update Banked Balance
            </h3>
            <p className="text-sm text-th-muted mb-4 leading-relaxed">
              {lineItems.find((i) => i.id === editingItemId)?.name} · FY {selectedYear}
            </p>

            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-sm font-bold text-th-text mb-1.5">
                  Target Division
                </label>
                <select
                  value={editDivisionId}
                  onChange={(e) => {
                    const divId = e.target.value;
                    setEditDivisionId(divId);
                    const val =
                      (dataStore[selectedYear] &&
                        dataStore[selectedYear][divId] &&
                        dataStore[selectedYear][divId][editingItemId]) ||
                      0;
                    setEditAmountStr(val.toString());
                  }}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold bg-th-input border border-th-border-strong text-th-text rounded-lg focus:ring-2 focus:ring-th-accent focus:outline-hidden"
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-th-text mb-1.5">
                  Amount (Hard Input)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-th-muted font-mono text-sm">
                    ₱
                  </span>
                  <input
                    type="text"
                    value={editAmountStr}
                    onChange={(e) => setEditAmountStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full pl-8 pr-4 py-2.5 text-base font-mono font-bold tabular-nums bg-th-input border border-th-border-strong text-th-text rounded-lg focus:ring-2 focus:ring-th-accent focus:outline-hidden"
                    autoFocus
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingItemId(null)}
                className="px-4 py-2 text-sm font-bold text-th-text bg-th-subtle border border-th-border-strong rounded-lg hover:bg-th-subtle-hover cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveEdit(editingItemId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover rounded-lg shadow-xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save to Data Bank</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
