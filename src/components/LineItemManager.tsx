import React, { useState, useMemo, useEffect } from 'react';
import {
  HierarchyMetaStore,
  HierarchyNodeLevel,
  HierarchyNodeUpdate,
  LineItemDefinition,
  StatementType,
  SubsectionType,
} from '../types/fs';
import { AGGREGATED_ACCUMULATED_DEPRECIATION_ID } from '../data/defaultLineItems';
import {
  getGroupMetaKey,
  getSectionMetaKey,
  getSubgroupMetaKey,
  getSubsectionMetaKey,
} from '../utils/hierarchyMeta';
import {
  Plus,
  Trash2,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Pencil,
  X,
  Check,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { StatementSwitcherBar } from './StatementSwitcherBar';
import { TipsButton } from './TipsButton';

interface LineItemManagerProps {
  lineItems: LineItemDefinition[];
  onAddLineItem: (item: Omit<LineItemDefinition, 'id' | 'order'>) => void;
  onUpdateLineItem: (id: string, updates: Omit<LineItemDefinition, 'id' | 'order'>) => void;
  onDeleteLineItem: (id: string) => void;
  onResetDefaultItems: () => void;
  hierarchyMeta?: HierarchyMetaStore;
  onUpdateHierarchyNode?: (update: HierarchyNodeUpdate) => void;
  selectedStatement?: FinancialStatementType;
  onSelectStatement?: (stmt: FinancialStatementType) => void;
}

interface HierarchyModalTarget {
  level: HierarchyNodeLevel;
  statementType: StatementType;
  oldSection?: string;
  oldSubsection: string;
  oldGroup?: string;
  oldSubgroup?: string;
  name: string;
  uacs?: string;
}

export const LineItemManager: React.FC<LineItemManagerProps> = ({
  lineItems,
  onAddLineItem,
  onUpdateLineItem,
  onDeleteLineItem,
  onResetDefaultItems,
  hierarchyMeta = {},
  onUpdateHierarchyNode,
  selectedStatement: controlledStatement,
  onSelectStatement,
}) => {
  const [internalStatement, setInternalStatement] = useState<FinancialStatementType>('position');
  const selectedStatement = controlledStatement ?? internalStatement;
  const setSelectedStatement = onSelectStatement ?? setInternalStatement;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubsectionFilter, setSelectedSubsectionFilter] = useState<string>('all');
  const [uacsFilter, setUacsFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [expandedSubsections, setExpandedSubsections] = useState<Record<string, boolean>>({});

  // Form states for adding new line item
  const [name, setName] = useState('');
  const [uacs, setUacs] = useState('');
  const [subsection, setSubsection] = useState<SubsectionType>('Current Assets');
  const [isCustomSubsection, setIsCustomSubsection] = useState(false);
  const [customSubsection, setCustomSubsection] = useState('');
  const [group, setGroup] = useState('Cash and Cash Equivalents');
  const [isCustomGroup, setIsCustomGroup] = useState(false);
  const [customGroup, setCustomGroup] = useState('');
  const [subgroup, setSubgroup] = useState('');
  const [isContra, setIsContra] = useState(false);

  // Confirm modals
  const [isAddConfirmOpen, setIsAddConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<LineItemDefinition | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Inline quick UACS editing state (supports grandfather/father/subgroup/child keys)
  const [inlineUacsKey, setInlineUacsKey] = useState<string | null>(null);
  const [inlineUacsValue, setInlineUacsValue] = useState('');

  // Edit Hierarchy Node (Grandfather / Father / Sub-Group) modal state
  const [editingHierarchyNode, setEditingHierarchyNode] = useState<HierarchyModalTarget | null>(
    null
  );
  const [editNodeName, setEditNodeName] = useState('');
  const [editNodeUacs, setEditNodeUacs] = useState('');

  // Edit Line Item modal state
  const [editingItem, setEditingItem] = useState<LineItemDefinition | null>(null);
  const [editName, setEditName] = useState('');
  const [editUacs, setEditUacs] = useState('');
  const [editSubsection, setEditSubsection] = useState<SubsectionType>('Current Assets');
  const [editIsCustomSubsection, setEditIsCustomSubsection] = useState(false);
  const [editCustomSubsection, setEditCustomSubsection] = useState('');
  const [editGroup, setEditGroup] = useState('');
  const [editIsCustomGroup, setEditIsCustomGroup] = useState(false);
  const [editCustomGroup, setEditCustomGroup] = useState('');
  const [editSubgroup, setEditSubgroup] = useState('');
  const [editIsContra, setEditIsContra] = useState(false);

  const defaultSubsectionOptions: SubsectionType[] =
    selectedStatement === 'cash_flows'
      ? [
          'Cash Flows from Operating Activities',
          'Cash Flows from Investing Activities',
          'Cash Flows from Financing Activities',
        ]
      : selectedStatement === 'performance'
      ? [
          'Revenue',
          'Current Operating Expenses',
          'Transfers, Assistance and Subsidy',
          'Other Non-Operating Income',
          'Losses',
        ]
      : selectedStatement === 'net_assets'
      ? ['Changes in Net Assets/Equity']
      : selectedStatement === 'budget_comparison'
      ? ['Receipts', 'Payments']
      : [
          'Current Assets',
          'Non-Current Assets',
          'Current Liabilities',
          'Non-Current Liabilities',
          'Net Assets/Equity',
        ];

  const groupSuggestionsBySubsection: Record<SubsectionType, string[]> = {
    'Current Assets': [
      'Cash and Cash Equivalents',
      'Investments',
      'Receivables',
      'Inventories',
      'Other Current Assets',
    ],
    'Revenue': [
      'Tax Revenue',
      'Service and Business Income',
      'Shares, Grants and Donations',
      'Gains',
      'Miscellaneous Income',
    ],
    'Current Operating Expenses': [
      'Personnel Services',
      'Maintenance and Other Operating Expenses',
      'Financial Expenses',
      'Direct Costs',
      'Non-Cash Expenses',
    ],
    'Transfers, Assistance and Subsidy': [
      'Financial Assistance/Subsidy from NGAs, LGUs, GOCCs',
      'Less: Financial Assistance/Subsidy to NGAs, LGUs, GOCCs',
    ],
    'Other Non-Operating Income': [
      'Sale of Assets',
      'Reversal of Impairment Loss',
      'Miscellaneous Income',
      'Gains',
    ],
    'Losses': ['Losses'],
    'Cash Flows from Operating Activities': [
      'Receipt of Notice of Cash Allocation',
      'Collection of Income/Revenues',
      'Receipt of Assistance and Subsidy from Other NGAs, LGUs and GOCCs',
      'Collection of Receivables',
      'Receipt of Inter-Agency Fund Transfers',
      'Receipt of Intra-Agency Fund Transfers',
      'Trust Receipts',
      'Other Receipts',
      'Adjustments',
      'Replenishment of Negotiated MDS Checks (for BTr)',
      'Remittance to National Treasury',
      'Payment of Expenses',
      'Payment to Suppliers and Creditors',
      'Other Payments',
      'Purchase of Inventories',
      'Purchase of Semi-Expendable Machinery, Equipment, Furniture, Fixtures and Books',
      'Grant of Cash Advances',
      'Prepayments',
      'Refund of Deposits',
      'Payment of Accounts Payables',
      'Payment of tax refunds payable',
      'Remittance of Personnel Benefit Contributions and Mandatory Deductions',
      'Grant of Financial Assistance/Subsidy',
      'Release of Inter-Agency Fund Transfers',
      'Release of Intra-Agency Fund Transfers',
      'Other Disbursements',
      'Reversal of Unutilized NCA',
    ],
    'Cash Flows from Investing Activities': [
      'Proceeds from Sale/Disposal of Property, Plant and Equipment',
      'Sale of Investments',
      'Receipt of Cash Dividends',
      'Proceeds from Matured/Return of Investments',
      'Collection of Long-Term Loans',
      'Proceeds from Sale of Other Assets',
      'Proceeds from Sale of Investment Property',
      'Proceeds from Sale of Biological Assets',
      'Proceeds from Sale of Intangible Assets',
      'Other Investing Receipts',
      'Purchase/Construction of Property, Plant and Equipment',
      'Purchase of Bearer Biological Assets',
      'Grant of Loans',
      'Purchase of Investments',
      'Purchase of Intangible Assets',
      'Other Investing Disbursements',
    ],
    'Cash Flows from Financing Activities': [
      'Financing Cash Inflows',
      'Financing Cash Outflows',
    ],
    'Changes in Net Assets/Equity': [
      'Balance at Beginning of Period',
      'Adjustments to Beginning Balance',
      'Restated Balance',
      'Changes in Net Assets/Equity for the Calendar Year',
      'Balance at End of Period',
    ],
    'Non-Current Assets': [
      'Investment Property',
      'Property, Plant and Equipment',
      'Heritage Assets',
      'Biological Assets',
      'Intangible Assets',
      'Other Non-Current Assets',
    ],
    'Current Liabilities': [
      'Financial Liabilities',
      'Inter-Agency Payables',
      'Intra-Agency Payables',
      'Trust Liabilities',
      'Deferred Credits/Unearned Revenue',
      'Provisions',
      'Other Payables',
    ],
    'Non-Current Liabilities': ['Non-Current Payables'],
    'Net Assets/Equity': ['Government Equity', 'Intermediate Accounts', 'Unrealized Gain/(Loss)'],
    'Receipts': ['RECEIPTS'],
    'Payments': ['PAYMENTS'],
  };

  const statementLineItems = useMemo(() => {
    return lineItems.filter(
      (item) =>
        item.id !== AGGREGATED_ACCUMULATED_DEPRECIATION_ID &&
        (item.statementType || 'position') === selectedStatement
    );
  }, [lineItems, selectedStatement]);

  const subsectionOptions = useMemo(() => {
    const set = new Set<string>(defaultSubsectionOptions);
    statementLineItems.forEach((item) => {
      if (item.subsection) set.add(item.subsection);
    });
    return Array.from(set) as SubsectionType[];
  }, [defaultSubsectionOptions, statementLineItems]);

  const activeSubsection = isCustomSubsection ? customSubsection.trim() : subsection;

  const availableGroups = useMemo(() => {
    const set = new Set<string>(groupSuggestionsBySubsection[activeSubsection] || []);
    statementLineItems.forEach((item) => {
      if (item.subsection === activeSubsection && item.group) {
        set.add(item.group);
      }
    });
    return Array.from(set);
  }, [activeSubsection, statementLineItems]);

  const editActiveSubsection = (
    editIsCustomSubsection ? editCustomSubsection.trim() : editSubsection
  ) as SubsectionType;

  const editAvailableGroups = useMemo(() => {
    const set = new Set<string>(groupSuggestionsBySubsection[editActiveSubsection] || []);
    statementLineItems.forEach((item) => {
      if (item.subsection === editActiveSubsection && item.group) {
        set.add(item.group);
      }
    });
    return Array.from(set);
  }, [editActiveSubsection, statementLineItems]);

  const editActiveGroup = editIsCustomGroup ? editCustomGroup.trim() : editGroup;

  const editAvailableSubgroups = useMemo(() => {
    const set = new Set<string>();
    statementLineItems.forEach((item) => {
      if (
        item.subsection === editActiveSubsection &&
        (!editActiveGroup || item.group === editActiveGroup) &&
        item.subgroup
      ) {
        set.add(item.subgroup);
      }
    });
    return Array.from(set);
  }, [editActiveSubsection, editActiveGroup, statementLineItems]);

  // Build complete ordered COA hierarchy tree (Grandfather -> Father -> Sub-Group -> Child Item)
  const hierarchyTree = useMemo(() => {
    const sorted = [...statementLineItems].sort((a, b) => a.order - b.order);
    type SubGroupNode = {
      type: 'subgroup';
      name: string;
      metaKey: string;
      uacs?: string;
      items: LineItemDefinition[];
    };
    type DirectItemNode = {
      type: 'item';
      item: LineItemDefinition;
    };
    type GroupNode = {
      name: string;
      metaKey: string;
      uacs?: string;
      children: Array<SubGroupNode | DirectItemNode>;
    };
    type SubsectionNode = {
      section: LineItemDefinition['section'];
      name: string;
      metaKey: string;
      uacs?: string;
      groups: GroupNode[];
    };

    const subNodes: SubsectionNode[] = [];
    const subMap = new Map<string, SubsectionNode>();

    sorted.forEach((item) => {
      const stmt = item.statementType || selectedStatement;
      const subName = item.subsection || 'General';
      let subNode = subMap.get(subName);
      if (!subNode) {
        const metaKey = getSubsectionMetaKey(stmt, subName);
        subNode = {
          section: item.section,
          name: subName,
          metaKey,
          uacs: hierarchyMeta[metaKey]?.uacs,
          groups: [],
        };
        subMap.set(subName, subNode);
        subNodes.push(subNode);
      }

      const grpName = item.group || 'General';
      let grpNode = subNode.groups.find((g) => g.name === grpName);
      if (!grpNode) {
        const metaKey = getGroupMetaKey(stmt, subName, grpName);
        grpNode = {
          name: grpName,
          metaKey,
          uacs: hierarchyMeta[metaKey]?.uacs,
          children: [],
        };
        subNode.groups.push(grpNode);
      }

      const sgrpName = item.subgroup?.trim();
      if (sgrpName) {
        let sgrpNode = grpNode.children.find(
          (c): c is SubGroupNode => c.type === 'subgroup' && c.name === sgrpName
        );
        if (!sgrpNode) {
          const metaKey = getSubgroupMetaKey(stmt, subName, grpName, sgrpName);
          sgrpNode = {
            type: 'subgroup',
            name: sgrpName,
            metaKey,
            uacs: hierarchyMeta[metaKey]?.uacs,
            items: [],
          };
          grpNode.children.push(sgrpNode);
        }
        sgrpNode.items.push(item);
      } else {
        grpNode.children.push({ type: 'item', item });
      }
    });

    return subNodes;
  }, [statementLineItems, hierarchyMeta, selectedStatement]);

  const getPositionSectionLabel = (sec: string) => {
    if (sec === 'ASSETS') return 'Assets';
    if (sec === 'LIABILITIES') return 'Liabilities';
    if (sec === 'EQUITY') return 'Net Assets/Equity';
    return sec;
  };

  const positionSectionNodes = useMemo(() => {
    if (selectedStatement !== 'position') return [];
    const map = new Map<
      string,
      {
        sectionKey: string;
        name: string;
        metaKey: string;
        uacs?: string;
        subsections: typeof hierarchyTree;
      }
    >();
    hierarchyTree.forEach((sub) => {
      const secKey = sub.section || 'ASSETS';
      let secNode = map.get(secKey);
      if (!secNode) {
        const metaKey = getSectionMetaKey('position', secKey);
        secNode = {
          sectionKey: secKey,
          name: getPositionSectionLabel(secKey),
          metaKey,
          uacs: hierarchyMeta[metaKey]?.uacs,
          subsections: [],
        };
        map.set(secKey, secNode);
      }
      secNode.subsections.push(sub);
    });
    return Array.from(map.values());
  }, [hierarchyTree, hierarchyMeta, selectedStatement]);

  const { totalHierarchyAccounts, uacsAssignedCount } = useMemo(() => {
    let total = 0;
    let assigned = 0;
    if (selectedStatement === 'position') {
      positionSectionNodes.forEach((sec) => {
        total += 1;
        if (sec.uacs && sec.uacs.trim()) assigned += 1;
      });
    }
    hierarchyTree.forEach((sub) => {
      total += 1;
      if (sub.uacs && sub.uacs.trim()) assigned += 1;
      sub.groups.forEach((grp) => {
        total += 1;
        if (grp.uacs && grp.uacs.trim()) assigned += 1;
        grp.children.forEach((child) => {
          if (child.type === 'subgroup') {
            total += 1;
            if (child.uacs && child.uacs.trim()) assigned += 1;
            child.items.forEach((it) => {
              total += 1;
              if (it.uacs && it.uacs.trim()) assigned += 1;
            });
          } else {
            total += 1;
            if (child.item.uacs && child.item.uacs.trim()) assigned += 1;
          }
        });
      });
    });
    return { totalHierarchyAccounts: total, uacsAssignedCount: assigned };
  }, [hierarchyTree, positionSectionNodes, selectedStatement]);

  const filteredTree = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const qAlpha = q.replace(/[^a-z0-9]/g, '');

    const matchesNode = (nodeName: string, nodeUacs?: string) => {
      if (!q) return true;
      const nameMatch = nodeName.toLowerCase().includes(q);
      const uacsLower = (nodeUacs || '').toLowerCase();
      const uacsAlpha = uacsLower.replace(/[^a-z0-9]/g, '');
      const uacsMatch =
        Boolean(uacsLower) &&
        (uacsLower.includes(q) || (qAlpha !== '' && uacsAlpha.includes(qAlpha)));
      return nameMatch || uacsMatch;
    };

    const matchesUacsState = (nodeUacs?: string) => {
      const hasUacs = Boolean(nodeUacs && nodeUacs.trim());
      if (uacsFilter === 'assigned') return hasUacs;
      if (uacsFilter === 'unassigned') return !hasUacs;
      return true;
    };

    return hierarchyTree
      .filter((sub) => selectedSubsectionFilter === 'all' || sub.name === selectedSubsectionFilter)
      .map((sub) => {
        const secMetaKey = getSectionMetaKey(selectedStatement, sub.section);
        const secUacs = hierarchyMeta[secMetaKey]?.uacs;
        const secSearchHit =
          selectedStatement === 'position' &&
          matchesNode(getPositionSectionLabel(sub.section), secUacs);
        const subSearchHit = secSearchHit || matchesNode(sub.name, sub.uacs);
        const subUacsHit = matchesUacsState(sub.uacs);

        const nextGroups = sub.groups
          .map((grp) => {
            const grpSearchHit = matchesNode(grp.name, grp.uacs);
            const grpUacsHit = matchesUacsState(grp.uacs);

            const nextChildren = grp.children
              .map((child) => {
                if (child.type === 'item') {
                  const it = child.item;
                  const itemSearchHit =
                    subSearchHit || grpSearchHit || matchesNode(it.name, it.uacs);
                  const itemUacsHit = matchesUacsState(it.uacs);
                  return itemSearchHit && itemUacsHit ? child : null;
                }

                const sgrpSearchHit =
                  subSearchHit || grpSearchHit || matchesNode(child.name, child.uacs);
                const sgrpUacsHit = matchesUacsState(child.uacs);

                const nextSubItems = child.items.filter((it) => {
                  const itemSearchHit = sgrpSearchHit || matchesNode(it.name, it.uacs);
                  const itemUacsHit = matchesUacsState(it.uacs);
                  return itemSearchHit && itemUacsHit;
                });

                if (nextSubItems.length > 0 || (sgrpSearchHit && sgrpUacsHit && child.items.length === 0) || (sgrpSearchHit && sgrpUacsHit && uacsFilter !== 'all')) {
                  return { ...child, items: nextSubItems };
                }
                return null;
              })
              .filter((c): c is NonNullable<typeof c> => c !== null);

            if (
              nextChildren.length > 0 ||
              ((subSearchHit || grpSearchHit) && grpUacsHit && uacsFilter !== 'all')
            ) {
              return { ...grp, children: nextChildren };
            }
            return null;
          })
          .filter((g): g is NonNullable<typeof g> => g !== null);

        if (
          nextGroups.length > 0 ||
          (subSearchHit && subUacsHit && uacsFilter !== 'all') ||
          (selectedStatement === 'position' &&
            matchesNode(getPositionSectionLabel(sub.section), secUacs) &&
            matchesUacsState(secUacs) &&
            uacsFilter !== 'all')
        ) {
          return { ...sub, groups: nextGroups };
        }
        return null;
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [hierarchyTree, hierarchyMeta, selectedStatement, searchQuery, selectedSubsectionFilter, uacsFilter]);

  useEffect(() => {
    setSelectedSubsectionFilter('all');
    setExpandedSubsections({});
    setInlineUacsKey(null);
    setInlineUacsValue('');
    const defaultSub: SubsectionType =
      selectedStatement === 'cash_flows'
        ? 'Cash Flows from Operating Activities'
        : selectedStatement === 'performance'
        ? 'Revenue'
        : selectedStatement === 'net_assets'
        ? 'Changes in Net Assets/Equity'
        : selectedStatement === 'budget_comparison'
        ? 'Receipts'
        : 'Current Assets';
    setSubsection(defaultSub);
    setIsCustomSubsection(false);
    setCustomSubsection('');
    setGroup(groupSuggestionsBySubsection[defaultSub]?.[0] || 'General');
    setIsCustomGroup(false);
    setCustomGroup('');
  }, [selectedStatement]);

  const handleSelectStatement = (stmt: FinancialStatementType) => {
    setSelectedStatement(stmt);
  };

  const handleInitiateAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (isCustomSubsection && !customSubsection.trim()) return;
    if (isCustomGroup && !customGroup.trim()) return;
    setIsAddConfirmOpen(true);
  };

  const deriveSectionForSubsection = (
    finalSubsection: string,
    stmt: string
  ): LineItemDefinition['section'] => {
    if (finalSubsection.includes('Operating Activities')) return 'CASH_OPERATING';
    if (finalSubsection.includes('Investing Activities')) return 'CASH_INVESTING';
    if (finalSubsection.includes('Financing Activities')) return 'CASH_FINANCING';
    if (finalSubsection === 'Revenue') return 'REVENUE';
    if (finalSubsection === 'Current Operating Expenses') return 'EXPENSES';
    if (finalSubsection === 'Transfers, Assistance and Subsidy') return 'TRANSFERS';
    if (finalSubsection === 'Other Non-Operating Income') return 'NON_OPERATING';
    if (finalSubsection === 'Losses') return 'LOSSES';
    if (stmt === 'cash_flows') return 'CASH_FLOWS';
    if (stmt === 'performance') return 'REVENUE';
    if (stmt === 'net_assets') return 'CHANGES_IN_NET_ASSETS';
    if (stmt === 'budget_comparison') {
      return finalSubsection === 'Payments' ? 'BUDGET_PAYMENTS' : 'BUDGET_RECEIPTS';
    }
    if (finalSubsection.includes('Assets')) return 'ASSETS';
    if (finalSubsection.includes('Liabilities')) return 'LIABILITIES';
    return 'EQUITY';
  };

  const handleConfirmAdd = () => {
    const finalSubsection = (isCustomSubsection ? customSubsection.trim() : subsection) as SubsectionType;
    const finalGroup = (isCustomGroup ? customGroup.trim() : group.trim()) || 'General';
    const section = deriveSectionForSubsection(finalSubsection, selectedStatement);

    onAddLineItem({
      name: name.trim(),
      uacs: uacs.trim() || undefined,
      statementType: selectedStatement,
      section,
      subsection: finalSubsection,
      group: finalGroup,
      subgroup: subgroup.trim() || undefined,
      isContra,
      isCustom: true,
    });

    setName('');
    setUacs('');
    setSubgroup('');
    setIsContra(false);
    setIsCustomSubsection(false);
    setCustomSubsection('');
    setSubsection(finalSubsection);
    setIsCustomGroup(false);
    setCustomGroup('');
    setGroup(finalGroup);
    setIsAddConfirmOpen(false);
  };

  const openEditModal = (item: LineItemDefinition) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditUacs(item.uacs || '');
    const inSubOptions = subsectionOptions.includes(item.subsection);
    if (inSubOptions) {
      setEditSubsection(item.subsection);
      setEditIsCustomSubsection(false);
      setEditCustomSubsection('');
    } else {
      setEditSubsection(subsectionOptions[0] || 'Current Assets');
      setEditIsCustomSubsection(true);
      setEditCustomSubsection(item.subsection);
    }

    const groupsForItemSub = new Set<string>(groupSuggestionsBySubsection[item.subsection] || []);
    statementLineItems.forEach((li) => {
      if (li.subsection === item.subsection && li.group) groupsForItemSub.add(li.group);
    });
    if (groupsForItemSub.has(item.group)) {
      setEditGroup(item.group);
      setEditIsCustomGroup(false);
      setEditCustomGroup('');
    } else {
      setEditGroup(Array.from(groupsForItemSub)[0] || '');
      setEditIsCustomGroup(true);
      setEditCustomGroup(item.group);
    }

    setEditSubgroup(item.subgroup || '');
    setEditIsContra(Boolean(item.isContra));
  };

  const handleSaveInlineUacsForItem = (item: LineItemDefinition) => {
    const trimmedUacs = inlineUacsValue.trim() || undefined;
    onUpdateLineItem(item.id, {
      name: item.name,
      uacs: trimmedUacs,
      statementType: item.statementType,
      section: item.section,
      subsection: item.subsection,
      group: item.group,
      subgroup: item.subgroup,
      isContra: item.isContra,
      parentItemId: item.parentItemId,
      isCustom: item.isCustom,
    });
    setInlineUacsKey(null);
    setInlineUacsValue('');
  };

  const handleSaveInlineUacsForHierarchy = (target: HierarchyModalTarget) => {
    const trimmedUacs = inlineUacsValue.trim() || undefined;
    onUpdateHierarchyNode?.({
      level: target.level,
      statementType: target.statementType,
      oldSection: target.oldSection,
      oldSubsection: target.oldSubsection,
      oldGroup: target.oldGroup,
      oldSubgroup: target.oldSubgroup,
      newName: target.name,
      uacs: trimmedUacs,
    });
    setInlineUacsKey(null);
    setInlineUacsValue('');
  };

  const openHierarchyEditModal = (target: HierarchyModalTarget) => {
    setEditingHierarchyNode(target);
    setEditNodeName(target.name);
    setEditNodeUacs(target.uacs || '');
  };

  const handleSaveHierarchyModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHierarchyNode) return;
    const trimmedName = editNodeName.trim();
    if (!trimmedName) return;

    onUpdateHierarchyNode?.({
      level: editingHierarchyNode.level,
      statementType: editingHierarchyNode.statementType,
      oldSection: editingHierarchyNode.oldSection,
      oldSubsection: editingHierarchyNode.oldSubsection,
      oldGroup: editingHierarchyNode.oldGroup,
      oldSubgroup: editingHierarchyNode.oldSubgroup,
      newName: trimmedName,
      uacs: editNodeUacs.trim() || undefined,
    });
    setEditingHierarchyNode(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const trimmedName = editName.trim();
    if (!trimmedName) return;
    if (editIsCustomSubsection && !editCustomSubsection.trim()) return;
    if (editIsCustomGroup && !editCustomGroup.trim()) return;

    const finalSubsection = (
      editIsCustomSubsection ? editCustomSubsection.trim() : editSubsection
    ) as SubsectionType;
    const finalGroup =
      (editIsCustomGroup ? editCustomGroup.trim() : editGroup.trim()) || 'General';
    const stmt = editingItem.statementType || selectedStatement;
    const section = deriveSectionForSubsection(finalSubsection, stmt);

    onUpdateLineItem(editingItem.id, {
      name: trimmedName,
      uacs: editUacs.trim() || undefined,
      statementType: editingItem.statementType,
      section,
      subsection: finalSubsection,
      group: finalGroup,
      subgroup: editSubgroup.trim() || undefined,
      isContra: editIsContra,
      parentItemId: editingItem.parentItemId,
      isCustom: editingItem.isCustom,
    });

    setEditingItem(null);
  };

  const handleConfirmDelete = () => {
    if (itemToDelete) {
      onDeleteLineItem(itemToDelete.id);
      setItemToDelete(null);
    }
  };

  return (
    <div className="w-full space-y-5">
      <StatementSwitcherBar
        selectedStatement={selectedStatement}
        onSelectStatement={handleSelectStatement}
      />
      <div className="@container w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex-[1_1_17rem] min-w-[min(100%,17rem)]">
          <h2 className="text-xl sm:text-2xl font-bold text-th-text flex items-center gap-2.5 flex-wrap">
            <span>Line Items Master Catalog</span>
            <TipsButton>
              <p>
                The accounts used by the statements, with their UACS codes from the COA chart of accounts. Search by name or UACS code, click Modify to fix a name or code, or click Without UACS to list accounts that have no code yet.
              </p>
            </TipsButton>
          </h2>
        </div>
        <button
          onClick={() => setIsResetConfirmOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-th-text bg-th-surface border border-th-border-strong rounded-lg shadow-2xs hover:bg-th-subtle transition-colors shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-th-muted shrink-0" />
          <span>Reset to Benchmark Line Items</span>
        </button>
      </div>

      {/* Add Line Item Form Card (or fixed-structure notice for fixed statements) */}
      {selectedStatement === 'net_assets' ? (
        <div className="civic-card p-5 transition-colors">
          <h3 className="text-base font-bold text-th-text flex items-center gap-2 flex-wrap">
            <span>Fixed Canonical Structure — Statement of Changes in Net Assets/Equity</span>
            <TipsButton heading="Net Assets Structure">
              <p>
                This statement uses only the standard Government Equity line items (Balance at January 1, Changes in Accounting Policy, Prior period errors, Other Adjustments, Restated Balance, Surplus/(Deficit) for the Period, Adjustment of net revenue recognized directly in net assets/equity, Others, and Balance at December 31). Itemized breakdowns in uploaded Excel files are automatically summed into their parent line item. You may still assign or edit UACS codes below.
              </p>
            </TipsButton>
          </h3>
        </div>
      ) : selectedStatement === 'budget_comparison' ? (
        <div className="civic-card p-5 transition-colors">
          <h3 className="text-base font-bold text-th-text flex items-center gap-2 flex-wrap">
            <span>Fixed Canonical Structure — Statement of Comparison of Budget and Actual Amounts</span>
            <TipsButton heading="Budget Comparison Structure">
              <p>
                This statement uses the standard Receipts (Tax Revenue, Service and Business Income, Assistance and Subsidy, Shares, Grants and Donations, Gains, Others) and Payments (Personnel Services, Maintenance and Other Operating Expenses, Capital Outlays, Financial Expenses, Others) line items. Totals, Differences (Final Budget less Actual), and Net Receipts/Payment are computed automatically. You may assign or edit UACS codes below.
              </p>
            </TipsButton>
          </h3>
        </div>
      ) : (
      <div className="civic-card p-6 transition-colors">
        <h3 className="text-lg font-bold text-th-text mb-4 flex items-center gap-2">
          <Plus className="w-5 h-5 text-th-muted" />
          Add Custom Line Item
        </h3>
        <form onSubmit={handleInitiateAdd} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-th-text mb-1.5">
                Line Item Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter line item name"
                className="w-full px-3.5 py-2.5 text-sm bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-th-text mb-1.5">
                UACS Code (Optional)
              </label>
              <input
                type="text"
                value={uacs}
                onChange={(e) => setUacs(e.target.value)}
                placeholder="Unified Account Code Structure (e.g. 10101010)"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-th-text mb-1.5">
                Statement Classification *
              </label>
              {isCustomSubsection ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={customSubsection}
                    onChange={(e) => setCustomSubsection(e.target.value)}
                    placeholder="Enter new classification name"
                    autoFocus
                    className="flex-1 px-3.5 py-2.5 text-sm bg-th-input border border-th-accent text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomSubsection(false);
                      setCustomSubsection('');
                    }}
                    className="px-3 py-2 text-xs font-medium text-th-text bg-th-subtle hover:bg-th-subtle-hover rounded-lg border border-th-border-strong cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <select
                  value={subsection}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__NEW__') {
                      setIsCustomSubsection(true);
                      setCustomSubsection('');
                      setIsCustomGroup(true);
                      setCustomGroup('');
                    } else {
                      setSubsection(val as SubsectionType);
                      const nextGroups = groupSuggestionsBySubsection[val as SubsectionType] || [];
                      setGroup(nextGroups[0] || '');
                      setIsCustomGroup(nextGroups.length === 0);
                      setCustomGroup('');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                >
                  {subsectionOptions.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="__NEW__">+ Create New Classification...</option>
                </select>
              )}
            </div>

            <div>
              <label className="block text-sm font-bold text-th-text mb-1.5">
                Account Group *
              </label>
              {isCustomGroup || availableGroups.length === 0 ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={customGroup}
                    onChange={(e) => setCustomGroup(e.target.value)}
                    placeholder="Enter new account group"
                    className="flex-1 px-3.5 py-2.5 text-sm bg-th-input border border-th-accent text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
                  />
                  {availableGroups.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomGroup(false);
                        setCustomGroup('');
                        setGroup(availableGroups[0]);
                      }}
                      className="px-3 py-2 text-xs font-medium text-th-text bg-th-subtle hover:bg-th-subtle-hover rounded-lg border border-th-border-strong cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              ) : (
                <select
                  value={availableGroups.includes(group) ? group : availableGroups[0]}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__NEW__') {
                      setIsCustomGroup(true);
                      setCustomGroup('');
                    } else {
                      setGroup(val);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                >
                  {availableGroups.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                  <option value="__NEW__">+ Create New Account Group...</option>
                </select>
              )}
            </div>

            <div>
              <label className="block text-sm font-bold text-th-text mb-1.5">
                Sub-Group (Optional)
              </label>
              <input
                type="text"
                value={subgroup}
                onChange={(e) => setSubgroup(e.target.value)}
                placeholder="Enter sub-group (optional)"
                className="w-full px-3.5 py-2.5 text-sm bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isContra}
                onChange={(e) => setIsContra(e.target.checked)}
                className="w-4 h-4 text-th-accent accent-th-accent rounded border-th-border-strong focus:ring-th-accent"
              />
              <span className="text-sm text-th-text font-medium">
                This is a contra-account (e.g. Allowance for Impairment or Accumulated Depreciation)
              </span>
            </label>

            <button
              type="submit"
              disabled={!name.trim()}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Line Item
            </button>
          </div>
        </form>
      </div>
      )}

      {/* Filter and Search Bar */}
      <div className="civic-card p-4 flex flex-col @2xl:flex-row items-stretch @2xl:items-center gap-3">
        <div className="relative flex-1 min-w-0 w-full">
          <Search className="w-4 h-4 text-th-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search line items by name, UACS code, or group..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full @2xl:w-auto min-w-0">
          <SlidersHorizontal className="w-4 h-4 text-th-muted shrink-0 hidden sm:block" />
          <select
            value={selectedSubsectionFilter}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedSubsectionFilter(val);
              if (val !== 'all') {
                setExpandedSubsections((prev) => ({ ...prev, [val]: true }));
              }
            }}
            className="min-w-0 max-w-full flex-1 sm:flex-none px-3.5 py-2.5 text-sm font-semibold bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
          >
            <option value="all">All Classifications ({statementLineItems.length})</option>
            {subsectionOptions.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setUacsFilter((prev) => (prev === 'unassigned' ? 'all' : 'unassigned'))}
            aria-pressed={uacsFilter === 'unassigned'}
            title="Show only accounts that don't have a UACS code yet"
            className={`shrink-0 px-3.5 py-2.5 text-sm font-bold rounded-lg border transition-colors cursor-pointer ${
              uacsFilter === 'unassigned'
                ? 'bg-amber-500 text-slate-950 border-amber-500'
                : 'bg-th-surface text-th-text border-th-border-strong hover:bg-th-subtle'
            }`}
          >
            {uacsFilter === 'unassigned'
              ? 'Show all accounts'
              : `Without UACS (${totalHierarchyAccounts - uacsAssignedCount})`}
          </button>

          <select
            value={uacsFilter}
            onChange={(e) => setUacsFilter(e.target.value as 'all' | 'assigned' | 'unassigned')}
            aria-label="Filter by UACS assignment"
            className="min-w-0 max-w-full flex-1 sm:flex-none px-3.5 py-2.5 text-sm font-semibold bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
          >
            <option value="all">All accounts ({totalHierarchyAccounts})</option>
            <option value="assigned">With UACS ({uacsAssignedCount})</option>
            <option value="unassigned">Without UACS ({totalHierarchyAccounts - uacsAssignedCount})</option>
          </select>
        </div>
      </div>

      {/* Indented COA Hierarchy Catalog */}
      <div className="civic-card overflow-hidden">
        <div className="app-table-head px-4 sm:px-6 py-3.5 border-b border-th-border bg-th-table-head flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-th-table-head-fg uppercase tracking-wider">
          <span>Account Hierarchy (Classification → Group → Sub-Group → Line Item) &amp; UACS</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const allCollapsed =
                  filteredTree.length > 0 &&
                  filteredTree.every((sub) => !expandedSubsections[sub.name]);
                if (allCollapsed) {
                  const next: Record<string, boolean> = {};
                  filteredTree.forEach((sub) => {
                    next[sub.name] = true;
                  });
                  setExpandedSubsections(next);
                } else {
                  setExpandedSubsections({});
                }
              }}
              className="text-[11px] font-semibold normal-case tracking-normal underline decoration-dotted underline-offset-2 opacity-85 hover:opacity-100 cursor-pointer"
            >
              {filteredTree.length > 0 &&
              filteredTree.every((sub) => !expandedSubsections[sub.name])
                ? 'Expand All'
                : 'Collapse All'}
            </button>
            <span>Actions</span>
          </div>
        </div>

        <div className="divide-y divide-th-border max-h-[720px] overflow-y-auto">
          {filteredTree.length === 0 ? (
            <div className="p-8 text-center text-sm text-th-muted">
              No accounts match your search.
            </div>
          ) : (
            filteredTree.map((sub, subIdx) => {
              const prevSub = subIdx > 0 ? filteredTree[subIdx - 1] : null;
              const showSectionHeader =
                selectedStatement === 'position' && (!prevSub || prevSub.section !== sub.section);
              const secMetaKey = getSectionMetaKey(selectedStatement, sub.section);
              const secUacs = hierarchyMeta[secMetaKey]?.uacs;
              const secLabel = getPositionSectionLabel(sub.section);
              const isEditingSecUacs = inlineUacsKey === secMetaKey;
              const secTarget: HierarchyModalTarget = {
                level: 'section',
                statementType: selectedStatement,
                oldSection: sub.section,
                oldSubsection: sub.name,
                name: secLabel,
                uacs: secUacs,
              };

              const isSubCollapsed =
                !expandedSubsections[sub.name] && !searchQuery.trim();
              const isEditingSubUacs = inlineUacsKey === sub.metaKey;
              const subTarget: HierarchyModalTarget = {
                level: 'subsection',
                statementType: selectedStatement,
                oldSubsection: sub.name,
                name: sub.name,
                uacs: sub.uacs,
              };

              return (
                <React.Fragment key={sub.metaKey}>
                  {showSectionHeader && (
                    <div className="px-4 sm:px-6 py-3 bg-th-primary/10 border-l-4 border-l-th-accent flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-base font-extrabold text-th-text">
                            {secLabel}
                          </span>
                          <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-th-accent text-th-accent-fg">
                            Major Class
                          </span>
                          {secUacs && !isEditingSecUacs && (
                            <button
                              type="button"
                              onClick={() => {
                                setInlineUacsKey(secMetaKey);
                                setInlineUacsValue(secUacs || '');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-mono font-bold text-th-accent-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                              title="Click to edit UACS code"
                            >
                              <span>UACS {secUacs}</span>
                            </button>
                          )}
                          {!secUacs && !isEditingSecUacs && (
                            <button
                              type="button"
                              onClick={() => {
                                setInlineUacsKey(secMetaKey);
                                setInlineUacsValue('');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-th-muted hover:text-th-accent-text underline decoration-dotted underline-offset-2 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add UACS</span>
                            </button>
                          )}
                        </div>

                        {isEditingSecUacs && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={inlineUacsValue}
                              onChange={(e) => setInlineUacsValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveInlineUacsForHierarchy(secTarget);
                                } else if (e.key === 'Escape') {
                                  setInlineUacsKey(null);
                                  setInlineUacsValue('');
                                }
                              }}
                              placeholder="Enter UACS (e.g. 1000000000)"
                              autoFocus
                              className="w-full sm:w-56 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-th-input border-2 border-th-accent text-th-text rounded-lg focus:outline-hidden"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveInlineUacsForHierarchy(secTarget)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-lg cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Save UACS</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInlineUacsKey(null);
                                setInlineUacsValue('');
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openHierarchyEditModal(secTarget)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-bold text-th-text bg-th-surface hover:bg-th-primary hover:text-th-primary-fg border border-th-border-strong rounded-lg shadow-2xs transition-colors cursor-pointer"
                          title={`Modify UACS for ${secLabel}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Modify</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Level 0: Grandfather (Classification / Subsection) */}
                  <div
                    onClick={() => {
                      if (searchQuery.trim()) return;
                      setExpandedSubsections((prev) => ({
                        ...prev,
                        [sub.name]: !prev[sub.name],
                      }));
                    }}
                    title={isSubCollapsed ? 'Click anywhere on row to expand' : 'Click anywhere on row to collapse'}
                    className={`group px-4 sm:px-6 py-3 bg-th-subtle/75 border-l-4 border-l-th-primary flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-th-subtle transition-colors ${
                      searchQuery.trim() ? '' : 'cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          aria-expanded={!isSubCollapsed}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (searchQuery.trim()) return;
                            setExpandedSubsections((prev) => ({
                              ...prev,
                              [sub.name]: !prev[sub.name],
                            }));
                          }}
                          className="inline-flex items-center gap-2 text-left rounded px-1 py-0.5 -ml-1 text-th-text cursor-pointer"
                          title={isSubCollapsed ? 'Expand classification' : 'Collapse classification'}
                        >
                          {isSubCollapsed ? (
                            <ChevronRight className="w-4 h-4 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 shrink-0" />
                          )}
                          <span className="text-sm sm:text-base font-bold text-th-text">
                            {sub.name}
                          </span>
                        </button>
                        <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-th-primary/15 text-th-text border border-th-border">
                          Classification
                        </span>
                        {sub.uacs && !isEditingSubUacs && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInlineUacsKey(sub.metaKey);
                              setInlineUacsValue(sub.uacs || '');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-mono font-bold text-th-accent-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                            title="Click to edit UACS code"
                          >
                            <span>UACS {sub.uacs}</span>
                          </button>
                        )}
                        {!sub.uacs && !isEditingSubUacs && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInlineUacsKey(sub.metaKey);
                              setInlineUacsValue('');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-th-muted hover:text-th-accent-text underline decoration-dotted underline-offset-2 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add UACS</span>
                          </button>
                        )}
                      </div>

                      {isEditingSubUacs && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 pl-6 flex flex-wrap items-center gap-2"
                        >
                          <input
                            type="text"
                            value={inlineUacsValue}
                            onChange={(e) => setInlineUacsValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveInlineUacsForHierarchy(subTarget);
                              } else if (e.key === 'Escape') {
                                setInlineUacsKey(null);
                                setInlineUacsValue('');
                              }
                            }}
                            placeholder="Enter UACS (e.g. 10100000)"
                            autoFocus
                            className="w-full sm:w-56 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-th-input border-2 border-th-accent text-th-text rounded-lg focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlineUacsForHierarchy(subTarget)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-lg cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save UACS</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInlineUacsKey(null);
                              setInlineUacsValue('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0"
                    >
                      <button
                        type="button"
                        onClick={() => openHierarchyEditModal(subTarget)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-bold text-th-text bg-th-surface hover:bg-th-primary hover:text-th-primary-fg border border-th-border-strong rounded-lg shadow-2xs transition-colors cursor-pointer"
                        title={`Modify classification: ${sub.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Modify</span>
                      </button>
                    </div>
                  </div>

                  {/* Groups & Descendants */}
                  {!isSubCollapsed &&
                    sub.groups.map((grp) => {
                      const isEditingGrpUacs = inlineUacsKey === grp.metaKey;
                      const grpTarget: HierarchyModalTarget = {
                        level: 'group',
                        statementType: selectedStatement,
                        oldSubsection: sub.name,
                        oldGroup: grp.name,
                        name: grp.name,
                        uacs: grp.uacs,
                      };

                      return (
                        <React.Fragment key={grp.metaKey}>
                          {/* Level 1: Father (Account Group) */}
                          <div className="group pl-8 sm:pl-12 pr-4 sm:pr-6 py-2.5 bg-th-subtle/30 border-l-4 border-l-th-border-strong flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-th-subtle/55 transition-colors">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <CornerDownRight className="w-3.5 h-3.5 text-th-muted shrink-0" />
                                <span className="text-sm font-bold text-th-text">
                                  {grp.name}
                                </span>
                                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-th-surface text-th-muted border border-th-border">
                                  Account Group
                                </span>
                                {grp.uacs && !isEditingGrpUacs && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInlineUacsKey(grp.metaKey);
                                      setInlineUacsValue(grp.uacs || '');
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-mono font-bold text-th-accent-text bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                                    title="Click to edit UACS code"
                                  >
                                    <span>UACS {grp.uacs}</span>
                                  </button>
                                )}
                                {!grp.uacs && !isEditingGrpUacs && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInlineUacsKey(grp.metaKey);
                                      setInlineUacsValue('');
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-th-muted hover:text-th-accent-text underline decoration-dotted underline-offset-2 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add UACS</span>
                                  </button>
                                )}
                              </div>

                              {isEditingGrpUacs && (
                                <div className="mt-2 pl-5 flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    value={inlineUacsValue}
                                    onChange={(e) => setInlineUacsValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSaveInlineUacsForHierarchy(grpTarget);
                                      } else if (e.key === 'Escape') {
                                        setInlineUacsKey(null);
                                        setInlineUacsValue('');
                                      }
                                    }}
                                    placeholder="Enter UACS (e.g. 10101000)"
                                    autoFocus
                                    className="w-full sm:w-56 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-th-input border-2 border-th-accent text-th-text rounded-lg focus:outline-hidden"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveInlineUacsForHierarchy(grpTarget)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-lg cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Save UACS</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInlineUacsKey(null);
                                      setInlineUacsValue('');
                                    }}
                                    className="px-2.5 py-1.5 text-xs font-semibold bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle rounded-lg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0">
                              <button
                                type="button"
                                onClick={() => openHierarchyEditModal(grpTarget)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-bold text-th-text bg-th-surface hover:bg-th-primary hover:text-th-primary-fg border border-th-border-strong rounded-lg shadow-2xs transition-colors cursor-pointer"
                                title={`Modify account group: ${grp.name}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Modify</span>
                              </button>
                            </div>
                          </div>

                          {/* Sub-Groups & Direct Leaf Line Items */}
                          {grp.children.map((child) => {
                            if (child.type === 'subgroup') {
                              const isEditingSgrpUacs = inlineUacsKey === child.metaKey;
                              const sgrpTarget: HierarchyModalTarget = {
                                level: 'subgroup',
                                statementType: selectedStatement,
                                oldSubsection: sub.name,
                                oldGroup: grp.name,
                                oldSubgroup: child.name,
                                name: child.name,
                                uacs: child.uacs,
                              };

                              return (
                                <React.Fragment key={child.metaKey}>
                                  {/* Level 2: Sub-Group */}
                                  <div className="group pl-12 sm:pl-20 pr-4 sm:pr-6 py-2.5 bg-th-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-th-subtle/40 transition-colors">
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <CornerDownRight className="w-3.5 h-3.5 text-th-muted/80 shrink-0" />
                                        <span className="text-sm font-semibold text-th-text">
                                          {child.name}
                                        </span>
                                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-th-subtle text-th-muted border border-th-border">
                                          Sub-Group
                                        </span>
                                        {child.uacs && !isEditingSgrpUacs && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setInlineUacsKey(child.metaKey);
                                              setInlineUacsValue(child.uacs || '');
                                            }}
                                            className="inline-flex items-center gap-1 text-xs font-mono font-bold text-th-accent-text bg-th-subtle hover:bg-th-subtle-hover border border-th-border-strong px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                                            title="Click to edit UACS code"
                                          >
                                            <span>UACS {child.uacs}</span>
                                          </button>
                                        )}
                                        {!child.uacs && !isEditingSgrpUacs && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setInlineUacsKey(child.metaKey);
                                              setInlineUacsValue('');
                                            }}
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-th-muted hover:text-th-accent-text underline decoration-dotted underline-offset-2 cursor-pointer"
                                          >
                                            <Plus className="w-3 h-3" />
                                            <span>Add UACS</span>
                                          </button>
                                        )}
                                      </div>

                                      {isEditingSgrpUacs && (
                                        <div className="mt-2 pl-5 flex flex-wrap items-center gap-2">
                                          <input
                                            type="text"
                                            value={inlineUacsValue}
                                            onChange={(e) => setInlineUacsValue(e.target.value)}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleSaveInlineUacsForHierarchy(sgrpTarget);
                                              } else if (e.key === 'Escape') {
                                                setInlineUacsKey(null);
                                                setInlineUacsValue('');
                                              }
                                            }}
                                            placeholder="Enter UACS (e.g. 10101010)"
                                            autoFocus
                                            className="w-full sm:w-56 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-th-input border-2 border-th-accent text-th-text rounded-lg focus:outline-hidden"
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleSaveInlineUacsForHierarchy(sgrpTarget)
                                            }
                                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-lg cursor-pointer"
                                          >
                                            <Check className="w-3.5 h-3.5" />
                                            <span>Save UACS</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setInlineUacsKey(null);
                                              setInlineUacsValue('');
                                            }}
                                            className="px-2.5 py-1.5 text-xs font-semibold bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle rounded-lg cursor-pointer"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0">
                                      <button
                                        type="button"
                                        onClick={() => openHierarchyEditModal(sgrpTarget)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-bold text-th-text bg-th-surface hover:bg-th-primary hover:text-th-primary-fg border border-th-border-strong rounded-lg shadow-2xs transition-colors cursor-pointer"
                                        title={`Modify sub-group: ${child.name}`}
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                        <span>Modify</span>
                                      </button>
                                    </div>
                                  </div>

                                  {/* Level 3: Child Line Items under Sub-Group */}
                                  {child.items.map((item) => {
                                    const itemKey = `item::${item.id}`;
                                    const isEditingInlineUacs = inlineUacsKey === itemKey;
                                    return (
                                      <div
                                        key={item.id}
                                        className="group pl-16 sm:pl-28 pr-4 sm:pr-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-th-subtle transition-colors text-sm"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="font-medium text-th-text flex items-center gap-2 flex-wrap">
                                            <span
                                              className="w-1.5 h-1.5 rounded-full bg-th-muted/70 shrink-0"
                                              aria-hidden="true"
                                            />
                                            <span className="text-sm sm:text-base font-medium">
                                              {item.name}
                                            </span>
                                            {item.uacs && !isEditingInlineUacs && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setInlineUacsKey(itemKey);
                                                  setInlineUacsValue(item.uacs || '');
                                                }}
                                                className="inline-flex items-center gap-1 text-xs font-mono font-bold text-th-accent-text bg-th-subtle hover:bg-th-subtle-hover border border-th-border-strong px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                                                title="Click to edit UACS code"
                                              >
                                                <span>UACS {item.uacs}</span>
                                              </button>
                                            )}
                                            {!item.uacs && !isEditingInlineUacs && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setInlineUacsKey(itemKey);
                                                  setInlineUacsValue('');
                                                }}
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-th-muted hover:text-th-accent-text underline decoration-dotted underline-offset-2 cursor-pointer"
                                              >
                                                <Plus className="w-3 h-3" />
                                                <span>Add UACS</span>
                                              </button>
                                            )}
                                            {item.isContra && (
                                              <span className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded font-semibold">
                                                Contra Account
                                              </span>
                                            )}
                                            {item.isCustom && (
                                              <span className="text-xs text-th-text bg-th-subtle border border-th-border-strong px-2 py-0.5 rounded font-semibold">
                                                Custom
                                              </span>
                                            )}
                                          </div>

                                          {isEditingInlineUacs && (
                                            <div className="mt-2 pl-3.5 flex flex-wrap items-center gap-2">
                                              <input
                                                type="text"
                                                value={inlineUacsValue}
                                                onChange={(e) => setInlineUacsValue(e.target.value)}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleSaveInlineUacsForItem(item);
                                                  } else if (e.key === 'Escape') {
                                                    setInlineUacsKey(null);
                                                    setInlineUacsValue('');
                                                  }
                                                }}
                                                placeholder="Enter UACS (e.g. 10101010)"
                                                autoFocus
                                                className="w-full sm:w-56 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-th-input border-2 border-th-accent text-th-text rounded-lg focus:outline-hidden"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleSaveInlineUacsForItem(item)}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-lg cursor-pointer"
                                              >
                                                <Check className="w-3.5 h-3.5" />
                                                <span>Save UACS</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setInlineUacsKey(null);
                                                  setInlineUacsValue('');
                                                }}
                                                className="px-2.5 py-1.5 text-xs font-semibold bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle rounded-lg cursor-pointer"
                                              >
                                                Cancel
                                              </button>
                                            </div>
                                          )}
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0 pl-3.5 sm:pl-0">
                                          <button
                                            type="button"
                                            onClick={() => openEditModal(item)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-bold text-th-text bg-th-surface hover:bg-th-primary hover:text-th-primary-fg border border-th-border-strong rounded-lg shadow-2xs transition-colors cursor-pointer"
                                            title={`Modify line item: ${item.name}`}
                                          >
                                            <Pencil className="w-3.5 h-3.5" />
                                            <span>Modify</span>
                                          </button>

                                          {!(
                                            (selectedStatement === 'net_assets' ||
                                              selectedStatement === 'budget_comparison') &&
                                            !item.isCustom
                                          ) && (
                                            <button
                                              type="button"
                                              onClick={() => setItemToDelete(item)}
                                              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-th-muted hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                                              title={`Delete line item: ${item.name}`}
                                              aria-label={`Delete line item: ${item.name}`}
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </React.Fragment>
                              );
                            }

                            // Level 2/3: Child Line Item directly under Father (no Sub-Group)
                            const item = child.item;
                            const itemKey = `item::${item.id}`;
                            const isEditingInlineUacs = inlineUacsKey === itemKey;
                            return (
                              <div
                                key={item.id}
                                className="group pl-12 sm:pl-20 pr-4 sm:pr-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-th-subtle transition-colors text-sm"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="font-medium text-th-text flex items-center gap-2 flex-wrap">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full bg-th-muted/70 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="text-sm sm:text-base font-medium">
                                      {item.name}
                                    </span>
                                    {item.uacs && !isEditingInlineUacs && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setInlineUacsKey(itemKey);
                                          setInlineUacsValue(item.uacs || '');
                                        }}
                                        className="inline-flex items-center gap-1 text-xs font-mono font-bold text-th-accent-text bg-th-subtle hover:bg-th-subtle-hover border border-th-border-strong px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                                        title="Click to edit UACS code"
                                      >
                                        <span>UACS {item.uacs}</span>
                                      </button>
                                    )}
                                    {!item.uacs && !isEditingInlineUacs && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setInlineUacsKey(itemKey);
                                          setInlineUacsValue('');
                                        }}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-th-muted hover:text-th-accent-text underline decoration-dotted underline-offset-2 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>Add UACS</span>
                                      </button>
                                    )}
                                    {item.isContra && (
                                      <span className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded font-semibold">
                                        Contra Account
                                      </span>
                                    )}
                                    {item.isCustom && (
                                      <span className="text-xs text-th-text bg-th-subtle border border-th-border-strong px-2 py-0.5 rounded font-semibold">
                                        Custom
                                      </span>
                                    )}
                                  </div>

                                  {isEditingInlineUacs && (
                                    <div className="mt-2 pl-3.5 flex flex-wrap items-center gap-2">
                                      <input
                                        type="text"
                                        value={inlineUacsValue}
                                        onChange={(e) => setInlineUacsValue(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleSaveInlineUacsForItem(item);
                                          } else if (e.key === 'Escape') {
                                            setInlineUacsKey(null);
                                            setInlineUacsValue('');
                                          }
                                        }}
                                        placeholder="Enter UACS (e.g. 10101010)"
                                        autoFocus
                                        className="w-full sm:w-56 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-th-input border-2 border-th-accent text-th-text rounded-lg focus:outline-hidden"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveInlineUacsForItem(item)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-lg cursor-pointer"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Save UACS</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setInlineUacsKey(null);
                                          setInlineUacsValue('');
                                        }}
                                        className="px-2.5 py-1.5 text-xs font-semibold bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle rounded-lg cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0 pl-3.5 sm:pl-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-bold text-th-text bg-th-surface hover:bg-th-primary hover:text-th-primary-fg border border-th-border-strong rounded-lg shadow-2xs transition-colors cursor-pointer"
                                    title={`Modify line item: ${item.name}`}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Modify</span>
                                  </button>

                                  {!(
                                    (selectedStatement === 'net_assets' ||
                                      selectedStatement === 'budget_comparison') &&
                                    !item.isCustom
                                  ) && (
                                    <button
                                      type="button"
                                      onClick={() => setItemToDelete(item)}
                                      className="min-w-[34px] min-h-[34px] flex items-center justify-center text-th-muted hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                                      title={`Delete line item: ${item.name}`}
                                      aria-label={`Delete line item: ${item.name}`}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>

      {/* Confirmation Modal for Adding Line Item */}
      <ConfirmModal
        isOpen={isAddConfirmOpen}
        title="Add New Line Item?"
        message={`Are you sure you want to add "${name.trim()}" under "${group.trim()}" (${subsection})? It will appear in line item selection dropdowns and on financial statements.`}
        confirmLabel="Yes, Add Item"
        cancelLabel="Cancel"
        variant="primary"
        onConfirm={handleConfirmAdd}
        onCancel={() => setIsAddConfirmOpen(false)}
      />

      {/* Confirmation Modal for Removing Line Item */}
      <ConfirmModal
        isOpen={itemToDelete !== null}
        title="Remove Line Item?"
        message={`Are you sure you want to remove "${itemToDelete?.name}"? It will no longer be available in the line item dropdown choices.`}
        confirmLabel="Yes, Remove Item"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setItemToDelete(null)}
      />

      {/* Confirmation Modal for Resetting to Defaults */}
      <ConfirmModal
        isOpen={isResetConfirmOpen}
        title="Reset Line Items to Benchmark?"
        message="Are you sure you want to restore the default line items from the official DepEd Regional Office VI Balance Sheet benchmark? Any custom items will be replaced with standard items."
        confirmLabel="Yes, Restore Defaults"
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={() => {
          onResetDefaultItems();
          setIsResetConfirmOpen(false);
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />

      {/* Modify Line Item Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs anim-overlay">
          <div className="anim-pop w-full max-w-xl bg-th-surface border-2 border-th-border-strong rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-th-subtle border-b border-th-border flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-th-primary text-th-primary-fg border border-th-border-strong">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-th-text">Modify Line Item</h3>
                  <p className="text-xs text-th-muted mt-0.5">
                    Update account title, classification, group, or sub-group without losing saved balances.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-surface border border-transparent hover:border-th-border-strong cursor-pointer"
                aria-label="Close modify dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-th-text mb-1.5">
                    Line Item Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Enter line item name"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-th-text mb-1.5">
                    UACS Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={editUacs}
                    onChange={(e) => setEditUacs(e.target.value)}
                    placeholder="e.g. 10101010"
                    className="w-full px-3.5 py-2.5 text-sm font-mono font-semibold bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-th-text mb-1.5">
                    Classification *
                  </label>
                  {editIsCustomSubsection ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={editCustomSubsection}
                        onChange={(e) => setEditCustomSubsection(e.target.value)}
                        placeholder="Enter classification"
                        className="flex-1 min-w-0 px-3 py-2 text-sm bg-th-input border border-th-accent text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditIsCustomSubsection(false);
                          setEditCustomSubsection('');
                        }}
                        className="px-2.5 py-2 text-xs font-semibold text-th-text bg-th-subtle hover:bg-th-subtle-hover rounded-lg border border-th-border-strong cursor-pointer shrink-0"
                      >
                        List
                      </button>
                    </div>
                  ) : (
                    <select
                      value={editSubsection}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__NEW__') {
                          setEditIsCustomSubsection(true);
                          setEditCustomSubsection('');
                          setEditIsCustomGroup(true);
                          setEditCustomGroup('');
                        } else {
                          const nextSub = val as SubsectionType;
                          setEditSubsection(nextSub);
                          const nextGroups = Array.from(
                            new Set([
                              ...(groupSuggestionsBySubsection[nextSub] || []),
                              ...statementLineItems
                                .filter((li) => li.subsection === nextSub && li.group)
                                .map((li) => li.group),
                            ])
                          );
                          if (!nextGroups.includes(editGroup)) {
                            setEditGroup(nextGroups[0] || '');
                            setEditIsCustomGroup(nextGroups.length === 0);
                            setEditCustomGroup('');
                          }
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                    >
                      {subsectionOptions.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                      <option value="__NEW__">+ Create New Classification...</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-bold text-th-text mb-1.5">
                    Account Group *
                  </label>
                  {editIsCustomGroup || editAvailableGroups.length === 0 ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={editCustomGroup}
                        onChange={(e) => setEditCustomGroup(e.target.value)}
                        placeholder="Enter account group"
                        className="flex-1 min-w-0 px-3 py-2 text-sm bg-th-input border border-th-accent text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent"
                      />
                      {editAvailableGroups.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditIsCustomGroup(false);
                            setEditCustomGroup('');
                            setEditGroup(editAvailableGroups[0]);
                          }}
                          className="px-2.5 py-2 text-xs font-semibold text-th-text bg-th-subtle hover:bg-th-subtle-hover rounded-lg border border-th-border-strong cursor-pointer shrink-0"
                        >
                          List
                        </button>
                      )}
                    </div>
                  ) : (
                    <select
                      value={editAvailableGroups.includes(editGroup) ? editGroup : editAvailableGroups[0]}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__NEW__') {
                          setEditIsCustomGroup(true);
                          setEditCustomGroup('');
                        } else {
                          setEditGroup(val);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                    >
                      {editAvailableGroups.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                      <option value="__NEW__">+ Create New Account Group...</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-sm font-bold text-th-text">
                    Sub-Group (Optional)
                  </label>
                  {editSubgroup && (
                    <button
                      type="button"
                      onClick={() => setEditSubgroup('')}
                      className="text-xs font-semibold text-th-muted hover:text-th-text underline cursor-pointer"
                    >
                      Clear sub-group
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  list="edit-subgroup-suggestions"
                  value={editSubgroup}
                  onChange={(e) => setEditSubgroup(e.target.value)}
                  placeholder="Enter sub-group or leave blank"
                  className="w-full px-3.5 py-2.5 text-sm bg-th-input border border-th-border-strong text-th-text rounded-lg focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                />
                <datalist id="edit-subgroup-suggestions">
                  {editAvailableSubgroups.map((sg) => (
                    <option key={sg} value={sg} />
                  ))}
                </datalist>
                {editAvailableSubgroups.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-th-muted font-semibold">Existing:</span>
                    {editAvailableSubgroups.map((sg) => (
                      <button
                        key={sg}
                        type="button"
                        onClick={() => setEditSubgroup(sg)}
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                          editSubgroup === sg
                            ? 'bg-th-primary text-th-primary-fg border-th-primary'
                            : 'bg-th-subtle hover:bg-th-subtle-hover text-th-text border-th-border-strong'
                        }`}
                      >
                        {sg}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editIsContra}
                  onChange={(e) => setEditIsContra(e.target.checked)}
                  className="w-4 h-4 text-th-accent accent-th-accent rounded border-th-border-strong focus:ring-th-accent"
                />
                <span className="text-sm text-th-text font-medium">
                  This is a contra-account (deducted from gross balance)
                </span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-th-border">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-sm font-bold text-th-text bg-th-subtle hover:bg-th-subtle-hover border border-th-border-strong rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editName.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 rounded-xl shadow-xs cursor-pointer transition-colors"
                >
                  <Check className="w-4 h-4" />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modify Grandfather / Father / Sub-Group Modal */}
      {editingHierarchyNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs anim-overlay">
          <div className="anim-pop w-full max-w-lg bg-th-surface border-2 border-th-border-strong rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-th-subtle border-b border-th-border flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-th-primary text-th-primary-fg border border-th-border-strong">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-th-text">
                    Modify{' '}
                    {editingHierarchyNode.level === 'section'
                      ? 'Major Class'
                      : editingHierarchyNode.level === 'subsection'
                      ? 'Classification'
                      : editingHierarchyNode.level === 'group'
                      ? 'Account Group'
                      : 'Sub-Group'}
                  </h3>
                  <p className="text-xs text-th-muted mt-0.5">
                    {editingHierarchyNode.level === 'section'
                      ? 'Assign or update the UACS code for this major financial statement class.'
                      : 'Update the account title or assign a UACS code. Renaming updates all nested accounts under it.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingHierarchyNode(null)}
                className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-surface border border-transparent hover:border-th-border-strong cursor-pointer"
                aria-label="Close modify dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHierarchyModal} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-th-text mb-1.5">
                  Account Title *
                </label>
                <input
                  type="text"
                  required
                  readOnly={editingHierarchyNode.level === 'section'}
                  value={editNodeName}
                  onChange={(e) => setEditNodeName(e.target.value)}
                  placeholder="Enter account title"
                  className={`w-full px-3.5 py-2.5 text-sm font-semibold bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent ${
                    editingHierarchyNode.level === 'section' ? 'opacity-75 cursor-not-allowed' : ''
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-th-text mb-1.5">
                  UACS Code (Optional)
                </label>
                <input
                  type="text"
                  value={editNodeUacs}
                  onChange={(e) => setEditNodeUacs(e.target.value)}
                  placeholder="e.g. 10101000"
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-semibold bg-th-input border border-th-border-strong rounded-lg text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent focus:border-th-accent"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-th-border">
                <button
                  type="button"
                  onClick={() => setEditingHierarchyNode(null)}
                  className="px-4 py-2 text-sm font-bold text-th-text bg-th-subtle hover:bg-th-subtle-hover border border-th-border-strong rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editNodeName.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-th-accent-fg bg-th-accent hover:bg-th-accent-hover disabled:opacity-50 rounded-xl shadow-xs cursor-pointer transition-colors"
                >
                  <Check className="w-4 h-4" />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
