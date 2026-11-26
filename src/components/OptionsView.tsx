import React, { useState, useEffect } from 'react';
import { Division, LineItemDefinition, FinancialDataStore } from '../types/fs';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { DataBankView } from './DataBankView';
import { DivisionManager } from './DivisionManager';
import { LineItemManager } from './LineItemManager';
import { TransferDivisionPanel } from './TransferDivisionModal';
import { Database, Building2, Sliders, RotateCcw, Settings, Sun, Moon, Check, Sparkles, ArrowLeftRight, Palette, Type } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { TipsButton } from './TipsButton';
import { useTheme } from '../context/ThemeContext';
import { COLOR_THEMES, TextScaleMode } from '../types/theme';

export type OptionsSubTab = 'databank' | 'divisions' | 'lineItems' | 'transfer' | 'theme';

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

  return (
    <div className="w-full space-y-6">
      {/* Options Header & Sub-Tab Bar */}
      <div className="civic-card p-5 sm:p-6 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-th-border">
          <div className="flex items-center gap-3.5 min-w-0">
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

          <div className="flex items-center gap-3 self-start sm:self-auto flex-wrap">
            <button
              type="button"
              onClick={() => setIsResetBenchmarkModalOpen(true)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-sm font-bold text-th-text bg-th-subtle hover:bg-th-subtle-hover rounded-xl transition-colors whitespace-nowrap border border-th-border-strong cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-th-muted" />
              <span>Restore Official Baseline Data</span>
            </button>
          </div>
        </div>

        {/* Options Sub-Tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('databank')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'databank'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>1. Data Bank &amp; Lookup</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('divisions')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'divisions'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>2. Offices ({divisions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('lineItems')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'lineItems'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>3. Accounts List ({lineItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('transfer')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'transfer'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>4. Move or Copy Office Data</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('theme')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              subTab === 'theme'
                ? 'bg-th-primary text-th-primary-fg border-th-primary'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>5. Display, Theme &amp; Text Size</span>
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

            {/* Light / Dark / System Mode Selection (Top for Immediate Discovery) */}
            <div className="p-5 bg-th-subtle/60 border border-th-border rounded-2xl space-y-3.5">
              <div className="flex items-center gap-2">
                <h4 className="text-base sm:text-lg font-bold text-th-text">
                  1. Screen Brightness (Light or Dark Mode)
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
            <div className="p-5 bg-th-subtle/60 border border-th-border rounded-2xl space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-base sm:text-lg font-bold text-th-text flex items-center gap-2 flex-wrap">
                    <Type className="w-5 h-5 text-th-accent-text shrink-0" />
                    <span>2. Screen Text Size &amp; Readability</span>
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
                  <div className="p-5 bg-th-subtle/60 border border-th-border rounded-2xl space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <h4 className="text-base font-bold text-th-text">
                          Recommended Themes
                        </h4>
                        <span className="px-2.5 py-0.5 rounded-md bg-th-primary text-th-primary-fg text-xs font-bold">
                          {recommendedThemes.length} Presets
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-th-muted">
                        Applies across both Light &amp; Dark modes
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
      </div>

      {/* Confirmation Modal for Benchmark Reset */}
      <ConfirmModal
        isOpen={isResetBenchmarkModalOpen}
        title="Reload PDF Benchmark Baseline?"
        message="Are you sure you want to restore the official benchmark balances from the attached Department of Education Regional Office VI Balance Sheet PDF? This will reset the baseline figures for 2025 and 2024."
        confirmLabel="Yes, Reload Benchmark"
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={() => {
          onResetBenchmark();
          setIsResetBenchmarkModalOpen(false);
        }}
        onCancel={() => setIsResetBenchmarkModalOpen(false)}
      />
    </div>
  );
};
