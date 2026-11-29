import React, { useState, useEffect } from 'react';
import { Division, LineItemDefinition, FinancialDataStore, HierarchyMetaStore, HierarchyNodeUpdate } from '../types/fs';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { DataBankView } from './DataBankView';
import { DivisionManager } from './DivisionManager';
import { LineItemManager } from './LineItemManager';
import { TransferDivisionPanel } from './TransferDivisionModal';
import { Database, Building2, Sliders, RotateCcw, Settings, Sun, Moon, Check, Sparkles, ArrowLeftRight, Palette, Type, Download, ClipboardCopy, Terminal, FolderDown, Laptop, ExternalLink } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { TipsButton } from './TipsButton';
import { useTheme } from '../context/ThemeContext';
import { COLOR_THEMES, TextScaleMode } from '../types/theme';
import { usePWAInstall } from '../hooks/usePWAInstall';

export type OptionsSubTab = 'databank' | 'divisions' | 'lineItems' | 'transfer' | 'theme' | 'download';

interface OptionsViewProps {
  initialSubTab?: OptionsSubTab;
  divisions: Division[];
  onAddDivision: (name: string) => void;
  onDeleteDivision: (id: string) => void;
  onResetDivisions: () => void;
  lineItems: LineItemDefinition[];
  onAddLineItem: (item: Omit<LineItemDefinition, 'id' | 'order'>) => void;
  onUpdateLineItem: (id: string, updates: Omit<LineItemDefinition, 'id' | 'order'>) => void;
  onDeleteLineItem: (id: string) => void;
  onResetLineItems: () => void;
  hierarchyMeta?: HierarchyMetaStore;
  onUpdateHierarchyNode?: (update: HierarchyNodeUpdate) => void;
  selectedYear: string;
  onSelectYear: (year: string) => void;
  dataStore: FinancialDataStore;
  onSaveAmount: (year: string, divisionId: string, lineItemId: string, amount: number) => void;
  onResetBenchmark: () => void;
  onTransferDivisionData: (
    fromYear: string,
    fromDivId: string,
    toYear: string,
    toDivId: string,
    mode: 'move' | 'copy'
  ) => void;
  selectedStatement?: FinancialStatementType;
  onSelectStatement?: (stmt: FinancialStatementType) => void;
}

export const OptionsView: React.FC<OptionsViewProps> = ({
  initialSubTab = 'databank',
  divisions,
  onAddDivision,
  onDeleteDivision,
  onResetDivisions,
  lineItems,
  onAddLineItem,
  onUpdateLineItem,
  onDeleteLineItem,
  onResetLineItems,
  hierarchyMeta,
  onUpdateHierarchyNode,
  selectedYear,
  onSelectYear,
  dataStore,
  onSaveAmount,
  onResetBenchmark,
  onTransferDivisionData,
  selectedStatement,
  onSelectStatement,
}) => {
  const [subTab, setSubTab] = useState<OptionsSubTab>(initialSubTab);

  // Sync subTab whenever requested from outer navigation
  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const [isResetBenchmarkModalOpen, setIsResetBenchmarkModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { isInstallable, isInIframe, install } = usePWAInstall();
  const {
    mode,
    isDark,
    setMode,
    themeId,
    setThemeId,
    useContrastAccent,
    setUseContrastAccent,
    textScale,
    setTextScale,
  } = useTheme();
  const activeTheme = COLOR_THEMES.find((t) => t.id === themeId) ?? COLOR_THEMES[0];
  const activeTonalHex = isDark ? activeTheme.tonalAccent.dark : activeTheme.tonalAccent.light;

  const handleCopySnippet = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Options Header & Sub-Tab Bar */}
      <div className="civic-card p-5 sm:p-6 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-4 border-b border-th-border">
          <div className="flex-[1_1_17rem] min-w-[min(100%,17rem)] flex items-center gap-3.5">
            <div className="p-3 bg-th-primary text-th-primary-fg rounded-xl shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-th-text flex items-center gap-2.5 flex-wrap">
                <span>Data, Offices &amp; Display</span>
                <TipsButton heading="Settings & Management">
                  <p>
                    Choose a section below to look up figures in the Data Bank, manage Schools Division Offices, customize the Accounts List, transfer data across years/offices, or adjust text size and Dark Mode.
                  </p>
                </TipsButton>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setIsResetBenchmarkModalOpen(true)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-sm font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-xl transition-colors whitespace-nowrap border border-red-200 dark:border-red-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Clear All Saved Data</span>
            </button>
          </div>
        </div>

        {/* Options Sub-Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('databank')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'databank'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Data Bank</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('divisions')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'divisions'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Offices ({divisions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('lineItems')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'lineItems'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Accounts List ({lineItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('transfer')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'transfer'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Move or Copy Data</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('theme')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'theme'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Display &amp; Theme</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('download')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'download'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Download &amp; Run App</span>
          </button>
        </div>
      </div>

      {/* Options Body */}
      <div>
        {subTab === 'databank' && (
          <DataBankView
            divisions={divisions}
            lineItems={lineItems}
            selectedYear={selectedYear}
            onSelectYear={onSelectYear}
            dataStore={dataStore}
            onSaveAmount={onSaveAmount}
          />
        )}

        {subTab === 'divisions' && (
          <DivisionManager
            divisions={divisions}
            onAddDivision={onAddDivision}
            onDeleteDivision={onDeleteDivision}
            onResetDefaults={onResetDivisions}
          />
        )}

        {subTab === 'lineItems' && (
          <LineItemManager
            lineItems={lineItems}
            onAddLineItem={onAddLineItem}
            onUpdateLineItem={onUpdateLineItem}
            onDeleteLineItem={onDeleteLineItem}
            onResetDefaultItems={onResetLineItems}
            hierarchyMeta={hierarchyMeta}
            onUpdateHierarchyNode={onUpdateHierarchyNode}
            selectedStatement={selectedStatement}
            onSelectStatement={onSelectStatement}
          />
        )}

        {subTab === 'transfer' && (
          <TransferDivisionPanel
            divisions={divisions}
            dataStore={dataStore}
            onTransfer={onTransferDivisionData}
            initialFromDivId="iloilo-div"
            initialToDivId="iloilo-city-div"
            initialYear="2024"
          />
        )}

        {subTab === 'theme' && (
          <div className="civic-card p-5 sm:p-7 space-y-6 transition-colors">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-th-text flex items-center gap-2.5 flex-wrap">
                <Palette className="w-5 h-5 text-th-accent-text shrink-0" />
                <span>Display Mode, Text Size &amp; Color Theme</span>
                <TipsButton heading="Display & Accessibility">
                  <p>
                    All display changes save automatically and apply right away across every screen.
                  </p>
                  <p>
                    Use Dark Mode to reduce glare in dim rooms, or choose Large / Extra Large text size for effortless reading.
                  </p>
                </TipsButton>
              </h3>
            </div>

            {/* Light / Dark / System Mode Selection */}
            <div className="p-4 bg-th-subtle/50 border border-th-border rounded-xl space-y-3">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold uppercase tracking-wide text-th-text">
                  Screen Brightness
                </h4>
                <TipsButton heading="Screen Brightness">
                  <p>
                    Dark Mode reduces screen glare in dim rooms; Light Mode matches printed paper sheets; Match Device follows your computer setting.
                  </p>
                </TipsButton>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={() => setMode('light')}
                  className={`p-4 min-h-[60px] rounded-xl border text-base font-bold flex items-center justify-between transition-all cursor-pointer ${
                    mode === 'light'
                      ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs'
                      : 'bg-th-surface text-th-text border-th-border hover:border-th-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Sun className={`w-5 h-5 ${mode === 'light' ? 'text-th-primary-fg' : 'text-th-muted'}`} />
                    <span>Light Mode</span>
                  </div>
                  {mode === 'light' && <Check className="w-5 h-5 text-th-primary-fg" />}
                </button>

                <button
                  type="button"
                  onClick={() => setMode('dark')}
                  className={`p-4 min-h-[60px] rounded-xl border text-base font-bold flex items-center justify-between transition-all cursor-pointer ${
                    mode === 'dark'
                      ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs'
                      : 'bg-th-surface text-th-text border-th-border hover:border-th-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Moon className={`w-5 h-5 ${mode === 'dark' ? 'text-th-primary-fg' : 'text-th-muted'}`} />
                    <span>Dark Mode</span>
                  </div>
                  {mode === 'dark' && <Check className="w-5 h-5 text-th-primary-fg" />}
                </button>

                <button
                  type="button"
                  onClick={() => setMode('system')}
                  className={`p-4 min-h-[60px] rounded-xl border text-base font-bold flex items-center justify-between transition-all cursor-pointer ${
                    mode === 'system'
                      ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs'
                      : 'bg-th-surface text-th-text border-th-border hover:border-th-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Sparkles className={`w-5 h-5 ${mode === 'system' ? 'text-th-primary-fg' : 'text-th-muted'}`} />
                    <span>Match Device</span>
                  </div>
                  {mode === 'system' && <Check className="w-5 h-5 text-th-primary-fg" />}
                </button>
              </div>
            </div>

            {/* Text Size & Readability Comfort */}
            <div className="p-4 bg-th-subtle/50 border border-th-border rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold uppercase tracking-wide text-th-text flex items-center gap-2 flex-wrap">
                    <Type className="w-4 h-4 text-th-accent-text shrink-0" />
                    <span>Text Size</span>
                    <TipsButton heading="Text Size">
                      <p>
                        Choose a larger size to make labels, amounts, and buttons easier to read on your monitor.
                      </p>
                    </TipsButton>
                  </h4>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
                {(
                  [
                    {
                      id: 'xs',
                      title: 'Extra Small',
                      desc: 'Fits maximum rows on small monitors',
                    },
                    {
                      id: 'small',
                      title: 'Small',
                      desc: 'Compact layout for wide tables',
                    },
                    {
                      id: 'standard',
                      title: 'Normal',
                      desc: 'Standard balanced size',
                    },
                    {
                      id: 'large',
                      title: 'Large (Recommended)',
                      desc: 'Comfortable everyday reading',
                    },
                    {
                      id: 'xlarge',
                      title: 'Extra Large',
                      desc: 'Biggest print for effortless reading',
                    },
                  ] as { id: TextScaleMode; title: string; desc: string }[]
                ).map((option) => {
                  const selected = textScale === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setTextScale(option.id)}
                      className={`p-4 min-h-[76px] rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        selected
                          ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs'
                          : 'bg-th-surface text-th-text border-th-border hover:border-th-border-strong'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-base font-bold">{option.title}</div>
                        <div className={`text-sm mt-0.5 ${selected ? 'opacity-90' : 'text-th-muted'}`}>
                          {option.desc}
                        </div>
                      </div>
                      {selected && <Check className="w-5 h-5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Theme Presets */}
            {(() => {
              const recommendedThemes = COLOR_THEMES.filter((t) => t.recommended);
              const additionalThemes = COLOR_THEMES.filter((t) => !t.recommended);

              const renderThemeCard = (preset: (typeof COLOR_THEMES)[number]) => {
                const isSelected = themeId === preset.id;
                const displayedThirdColor = useContrastAccent
                  ? preset.colors.accent
                  : isDark
                  ? preset.tonalAccent.dark
                  : preset.tonalAccent.light;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setThemeId(preset.id)}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-th-surface border-th-accent ring-2 ring-th-accent/35 shadow-sm'
                        : 'bg-th-surface border-th-border hover:border-th-border-strong'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-base font-bold text-th-text flex items-center gap-2">
                          <span>{preset.name}</span>
                        </div>
                        <p className="text-sm text-th-muted mt-1 leading-relaxed">
                          {preset.description}
                        </p>
                      </div>
                      {isSelected && (
                        <span className="w-6 h-6 rounded-full bg-th-accent text-th-accent-fg flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-th-border">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-6 h-6 rounded-md border border-black/15 dark:border-white/20 shadow-2xs"
                          style={{ backgroundColor: preset.colors.primary }}
                          title={`Primary: ${preset.colors.primary}`}
                        />
                        <span
                          className="w-6 h-6 rounded-md border border-black/15 dark:border-white/20 shadow-2xs"
                          style={{ backgroundColor: preset.colors.light }}
                          title={`Surface / Light: ${preset.colors.light}`}
                        />
                        <span
                          className="w-6 h-6 rounded-md border border-black/15 dark:border-white/20 shadow-2xs"
                          style={{ backgroundColor: displayedThirdColor }}
                          title={
                            useContrastAccent
                              ? `Contrasting Accent: ${displayedThirdColor}`
                              : `Primary Shade Accent: ${displayedThirdColor}`
                          }
                        />
                      </div>
                      <span className="text-xs font-mono font-semibold text-th-muted">
                        {preset.colors.primary} · {preset.colors.light} · {displayedThirdColor}
                      </span>
                    </div>
                  </button>
                );
              };

              return (
                <div className="space-y-5">
                  {/* Recommended Themes */}
                  <div className="p-4 bg-th-subtle/50 border border-th-border rounded-xl space-y-3.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="text-sm font-bold uppercase tracking-wide text-th-text">
                        Recommended Themes
                      </h4>
                      <span className="text-xs font-medium text-th-muted">
                        {recommendedThemes.length} presets · Light &amp; Dark ready
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {recommendedThemes.map(renderThemeCard)}
                    </div>
                  </div>

                  {/* Additional Color Themes */}
                  <div className="p-6 bg-th-subtle border border-th-border rounded-xl space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="text-base font-bold text-th-text">
                        More Color Themes
                      </h4>
                      <span className="text-sm font-semibold text-th-muted">
                        {additionalThemes.length} Classic &amp; Calm Presets
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {additionalThemes.map(renderThemeCard)}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Accent Color Mode Selection */}
            <div className="p-5 bg-th-subtle/60 border border-th-border rounded-2xl space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h4 className="text-base font-bold text-th-text flex items-center gap-2 flex-wrap">
                    <span>Accent Color Style</span>
                    <TipsButton heading="Accent Color Style">
                      <p>
                        Choose whether primary action buttons and focus indicators use the theme&apos;s contrasting 3rd color or a tonal shade of its 1st primary color.
                      </p>
                    </TipsButton>
                  </h4>
                </div>
                <span className="text-xs sm:text-sm font-mono font-semibold text-th-muted">
                  Active: {useContrastAccent ? activeTheme.colors.accent : activeTonalHex}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setUseContrastAccent(true)}
                  className={`p-4 rounded-xl border text-left flex items-center justify-between gap-4 transition-all cursor-pointer ${
                    useContrastAccent
                      ? 'bg-th-surface text-th-text border-th-accent ring-2 ring-th-accent/35 shadow-sm'
                      : 'bg-th-surface text-th-text border-th-border hover:border-th-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-lg border border-black/15 dark:border-white/20 shrink-0 shadow-2xs"
                      style={{ backgroundColor: activeTheme.colors.accent }}
                    />
                    <div className="min-w-0">
                      <div className="text-base font-bold text-th-text">
                        Use Contrasting Color (3rd Color)
                      </div>
                      <p className="text-sm text-th-muted mt-0.5 leading-relaxed">
                        Applies {activeTheme.name}&apos;s distinct accent ({activeTheme.colors.accent}) for primary action buttons.
                      </p>
                    </div>
                  </div>
                  {useContrastAccent && (
                    <span className="w-6 h-6 rounded-full bg-th-accent text-th-accent-fg flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setUseContrastAccent(false)}
                  className={`p-4 rounded-xl border text-left flex items-center justify-between gap-4 transition-all cursor-pointer ${
                    !useContrastAccent
                      ? 'bg-th-surface text-th-text border-th-accent ring-2 ring-th-accent/35 shadow-sm'
                      : 'bg-th-surface text-th-text border-th-border hover:border-th-border-strong'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-lg border border-black/15 dark:border-white/20 shrink-0 shadow-2xs"
                      style={{ backgroundColor: activeTonalHex }}
                    />
                    <div className="min-w-0">
                      <div className="text-base font-bold text-th-text">
                        Use Shade of Primary Color (1st Color)
                      </div>
                      <p className="text-sm text-th-muted mt-0.5 leading-relaxed">
                        Replaces the contrasting color with a tonal shade ({activeTonalHex}) derived from {activeTheme.colors.primary}.
                      </p>
                    </div>
                  </div>
                  {!useContrastAccent && (
                    <span className="w-6 h-6 rounded-full bg-th-accent text-th-accent-fg flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  )}
                </button>
              </div>
            </div>

          </div>
        )}

        {subTab === 'download' && (
          <div className="civic-card p-5 sm:p-7 space-y-6 transition-colors">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-th-border">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="p-2.5 bg-th-primary text-th-primary-fg rounded-xl shrink-0">
                  <FolderDown className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-th-accent text-th-accent-fg text-[11px] font-bold uppercase tracking-wide mb-1.5">
                    Primary Way to Download &amp; Install
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-th-text">
                    Download the Desktop Installer (or Run from GitHub)
                  </h3>
                  <p className="text-xs sm:text-sm text-th-muted mt-1 leading-relaxed max-w-3xl">
                    Download the ready-made <strong className="text-th-text">Windows Setup Wizard (.exe)</strong> that installs straight into <code className="font-mono text-th-text">C:\Program Files\</code>, or build from the GitHub source folder below.
                  </p>
                </div>
              </div>
            </div>

            {/* Option A (Primary): Ready-Made Installer from GitHub Releases */}
            <div className="p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border-2 border-emerald-400/60 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold uppercase tracking-wide">
                    Recommended · Like a Normal App Installer
                  </div>
                  <h4 className="text-base sm:text-lg font-bold text-th-text">
                    1-Click Windows Setup (.exe) &amp; Mac (.dmg) — Installs into Program Files
                  </h4>
                  <ol className="text-xs sm:text-sm text-th-muted leading-relaxed space-y-1 list-decimal list-inside">
                    <li>
                      Push or sync these updates to your <code className="font-mono text-th-text font-semibold">main</code> branch on GitHub (or open <strong className="text-th-text">Build Status (Actions) → Run workflow</strong>) and wait <strong className="text-th-text">~3 minutes</strong> for GitHub&apos;s cloud builder to finish.
                    </li>
                    <li>
                      Click <strong className="text-th-text">Download Installer (GitHub Releases)</strong> to get <code className="font-mono text-th-text font-semibold">DepEd-RO6-Financial-Statements-Setup-1.0.0.exe</code> (Windows) or <code className="font-mono text-th-text font-semibold">.dmg</code> (Mac)—<strong className="text-th-text">no Node.js or Command Prompt needed</strong>.
                    </li>
                    <li>
                      Double-click the <code className="font-mono text-th-text">.exe</code>, accept the Windows Administrator prompt, and it installs into <code className="font-mono text-th-text font-semibold">C:\Program Files\DepEd Region VI Financial Statements\</code> with Desktop &amp; Start Menu shortcuts.
                    </li>
                  </ol>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href="https://github.com/michaelalim/Revamped-version/releases/latest"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Download Installer (GitHub Releases)</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <a
                    href="https://github.com/michaelalim/Revamped-version/actions/workflows/build-desktop.yml"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong text-th-text text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Build Status (Actions)</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-th-surface/90 border border-th-border text-xs text-th-muted leading-relaxed space-y-1">
                <div>
                  <strong className="text-th-text">If Windows SmartScreen appears:</strong> Because this community installer is unsigned, Windows may show &ldquo;Windows protected your PC.&rdquo; Click <strong className="text-th-text">More info → Run anyway</strong>.
                </div>
                <div>
                  <strong className="text-th-text">If Windows 11 Smart App Control blocks unsigned .exe files:</strong> Open{' '}
                  <a
                    href="https://ais-pre-goopf3mzrtfplx75npp7go-1017767059581.asia-east1.run.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold text-th-accent-text"
                  >
                    the live web app
                  </a>{' '}
                  in <strong className="text-th-text">Google Chrome</strong> or <strong className="text-th-text">Microsoft Edge</strong> and use <strong className="text-th-text">Install Desktop App</strong> in the sidebar—browser-installed apps are trusted automatically with zero blocks.
                </div>
              </div>
            </div>

            <div className="text-xs font-bold uppercase tracking-wider text-th-muted pt-1">
              Developer / Source Code Option: Run or Package Manually from GitHub ZIP
            </div>

            {/* Step-by-Step Primary GitHub Guide */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Step 1 */}
              <div className="p-4 sm:p-5 rounded-xl bg-th-subtle/50 border border-th-border space-y-3">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm sm:text-base font-bold text-th-text">
                      Get the GitHub Folder &amp; Install Node.js
                    </h4>
                    <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
                      Install <strong className="text-th-text">Node.js (v22 or newer)</strong> from <strong className="text-th-text">nodejs.org</strong>. On GitHub, click <strong className="text-th-text">Code → Download ZIP</strong> and unzip the folder—or run:
                    </p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-th-surface border border-th-border-strong flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-th-text break-all">
                    git clone https://github.com/michaelalim/Revamped-version.git
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopySnippet(
                        'git clone https://github.com/michaelalim/Revamped-version.git',
                        'clone'
                      )
                    }
                    className="px-2.5 py-1.5 rounded-md bg-th-subtle hover:bg-th-subtle-hover border border-th-border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'clone' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Step 2 */}
              <div className="p-4 sm:p-5 rounded-xl bg-th-subtle/50 border border-th-border space-y-3">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="min-w-0 space-y-1.5">
                    <h4 className="text-sm sm:text-base font-bold text-th-text">
                      Open a Terminal Inside the Unzipped Folder
                    </h4>
                    <ul className="text-xs sm:text-sm text-th-muted space-y-1 leading-relaxed">
                      <li>
                        <strong className="text-th-text">Windows:</strong> Open the unzipped folder, click the top folder address bar, type <code className="font-mono text-th-text bg-th-surface px-1.5 py-0.5 rounded border border-th-border">cmd</code>, and press <strong className="text-th-text">Enter</strong>.
                      </li>
                      <li>
                        <strong className="text-th-text">Mac:</strong> Right-click the unzipped folder → <strong className="text-th-text">Services → New Terminal at Folder</strong> (or open Terminal and <code className="font-mono text-th-text">cd</code> into it).
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="p-4 sm:p-5 rounded-xl bg-th-subtle/50 border border-th-border space-y-3">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm sm:text-base font-bold text-th-text">
                      Install Packages &amp; Start the App (First Time Setup)
                    </h4>
                    <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
                      Run this command once to install everything and start the app, then open <strong className="text-th-text font-mono">http://localhost:3000</strong> in Chrome, Edge, or Safari:
                    </p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-th-surface border border-th-border-strong flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-th-text break-all">
                    npm install &amp;&amp; npm run dev
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopySnippet('npm install && npm run dev', 'dev')}
                    className="px-2.5 py-1.5 rounded-md bg-th-subtle hover:bg-th-subtle-hover border border-th-border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'dev' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-th-muted leading-relaxed">
                  Always open <strong className="font-mono text-th-text">http://localhost:3000</strong> (not the <code className="font-mono">10.x / 192.168.x</code> Network IP) if you want Chrome&apos;s Install button, or run <code className="font-mono text-th-text">npm run desktop:start</code> to open straight in a standalone desktop window.
                </p>
              </div>

              {/* Step 4 */}
              <div className="p-4 sm:p-5 rounded-xl bg-th-subtle/50 border border-th-border space-y-3">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    4
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm sm:text-base font-bold text-th-text">
                      Create a Desktop App Icon (No Batch Window!)
                    </h4>
                    <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
                      <strong className="text-th-text">Fastest (0 MB download, 1 second):</strong> Creates a real DepEd icon on your Desktop that opens in its own standalone window with zero terminal or <code className="font-mono text-th-text">.bat</code> window:
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300/70 dark:border-emerald-800 flex items-center justify-between gap-2">
                  <code className="text-xs font-mono font-bold text-th-text">
                    npm run desktop:app
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopySnippet('npm run desktop:app', 'app')}
                    className="px-2.5 py-1.5 rounded-md bg-th-surface hover:bg-th-subtle-hover border border-th-border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'app' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs text-th-muted leading-relaxed">
                  Or build a full offline Electron <code className="font-mono text-th-text">.exe</code> / <code className="font-mono text-th-text">.app</code> into <code className="font-mono text-th-text">desktop/release/</code> (requires downloading ~110 MB Electron binary):
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-th-surface border border-th-border-strong space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-th-text">
                        Windows (.exe)
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopySnippet('npm run desktop:win', 'win')}
                        className="px-2 py-1 rounded bg-th-subtle hover:bg-th-subtle-hover border border-th-border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'win' ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <ClipboardCopy className="w-3 h-3" />
                        )}
                        <span>{copiedKey === 'win' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <code className="block text-[11px] font-mono text-th-text">
                      npm run desktop:win
                    </code>
                  </div>

                  <div className="p-2.5 rounded-lg bg-th-surface border border-th-border-strong space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-th-text">
                        macOS (.app)
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopySnippet('npm run desktop:mac', 'mac')}
                        className="px-2 py-1 rounded bg-th-subtle hover:bg-th-subtle-hover border border-th-border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'mac' ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <ClipboardCopy className="w-3 h-3" />
                        )}
                        <span>{copiedKey === 'mac' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <code className="block text-[11px] font-mono text-th-text">
                      npm run desktop:mac
                    </code>
                  </div>
                </div>
              </div>
            </div>

            {/* Secondary Option: Browser Install (Zero-Block Fallback) */}
            <div className="p-4 sm:p-5 rounded-xl bg-th-subtle/35 border border-th-border flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="p-2 rounded-lg bg-th-surface border border-th-border text-th-accent-text shrink-0">
                  <Laptop className="w-4 h-4" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-bold text-th-text flex items-center gap-2 flex-wrap">
                    <span>Zero-Block Alternative: Install Straight From Chrome, Edge, or Safari</span>
                  </div>
                  <p className="text-xs text-th-muted leading-relaxed">
                    Open the live web app in Chrome, Edge, or Safari and click <strong className="text-th-text">Install Desktop App</strong> in the bottom-left sidebar for visual step-by-step instructions to create an offline Desktop or Mac Dock app icon—works even when Windows Smart App Control blocks unsigned <code className="font-mono">.exe</code> files.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href="https://ais-pre-goopf3mzrtfplx75npp7go-1017767059581.asia-east1.run.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-th-surface border border-th-border-strong hover:bg-th-subtle-hover text-xs font-bold text-th-text inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Live Web App</span>
                </a>
                {isInstallable && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-th-accent text-th-accent-fg hover:bg-th-accent-hover text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Now</span>
                  </button>
                )}
                {isInIframe && (
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3.5 py-2 rounded-xl bg-th-surface border border-th-border-strong hover:bg-th-subtle-hover text-xs font-bold text-th-text inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </a>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-th-muted">
              <Terminal className="w-4 h-4 shrink-0 text-th-accent-text" />
              <span>
                Tip: After the first <code className="font-mono text-th-text">npm install</code>, you only need <code className="font-mono text-th-text">npm run dev</code> (or your packaged <code className="font-mono text-th-text">.exe</code> / <code className="font-mono text-th-text">.app</code>) to open the app anytime.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Clearing All Saved Data */}
      <ConfirmModal
        isOpen={isResetBenchmarkModalOpen}
        title="Clear All Financial Data?"
        message="Are you sure you want to remove all saved financial balances across all divisions and fiscal years? Every division will be reset to zero."
        confirmLabel="Yes, Clear All Data"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          onResetBenchmark();
          setIsResetBenchmarkModalOpen(false);
        }}
        onCancel={() => setIsResetBenchmarkModalOpen(false)}
      />
    </div>
  );
};
