import { tw } from '../appVariant';
import React from 'react';
import { ActiveTab } from './Navbar';
import { PAGE_INFO } from './SidebarNav';

const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'status', label: 'Status' },
  { id: 'matrix', label: tw('Compare offices') },
  { id: 'changes', label: 'Year to year' },
];

/** Region VI: the three checking pages shown as tabs of one "Check & Compare" page. */
export const CheckCompareTabs: React.FC<{ activeTab: ActiveTab; onChange: (tab: ActiveTab) => void }> = ({
  activeTab,
  onChange,
}) => (
  <div role="tablist" aria-label="Check and compare" className="no-print flex flex-wrap gap-1.5 p-1.5 civic-card">
    {TABS.map((t) => {
      const active = activeTab === t.id;
      return (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(t.id)}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-left cursor-pointer transition-colors ${
            active ? 'bg-th-primary text-th-primary-fg shadow-xs' : 'text-th-text hover:bg-th-subtle-hover'
          }`}
        >
          <span className="block text-sm font-bold leading-snug">{t.label}</span>
          <span className={`block text-xs leading-snug ${active ? 'text-th-primary-fg/80' : 'text-th-muted'}`}>
            {PAGE_INFO[t.id].description}
          </span>
        </button>
      );
    })}
  </div>
);
