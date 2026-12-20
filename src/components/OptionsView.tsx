import React, { useState, useEffect } from 'react';
import { tw } from '../appVariant';
import { Division, LineItemDefinition, FinancialDataStore, HierarchyMetaStore, HierarchyNodeUpdate } from '../types/fs';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { DataBankView } from './DataBankView';
import { UpdateCheckCard } from './UpdateCheckCard';
import { DataBackupCard } from './DataBackupCard';
import { FinishedYearsCard } from './FinishedYearsCard';
import { DisplayOptionsCard } from './DisplayOptionsCard';
import { DivisionManager } from './DivisionManager';
import { LineItemManager } from './LineItemManager';
import { TransferDivisionPanel } from './TransferDivisionModal';
import { Database, Building2, Sliders, Settings, Check, ArrowLeftRight, History, Download, ClipboardCopy, Terminal, FolderDown, Stethoscope } from 'lucide-react';
import { IS_FUNDS_APP } from '../appVariant';
import { HealthCheckView } from './HealthCheckView';
import { ConfirmModal } from './ConfirmModal';
import { TipsButton } from './TipsButton';
import { WindowsInstallSteps } from './HowToInstallView';
import { ChangeHistoryView } from './ChangeHistoryView';

export type OptionsSubTab = 'databank' | 'divisions' | 'lineItems' | 'transfer' | 'history' | 'health' | 'download';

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
  onClearOfficeYear?: (year: string, officeId: string) => void;
  onTransferDivisionData: (
    fromYear: string,
    fromDivId: string,
    toYear: string,
    toDivId: string,
    mode: 'move' | 'copy'
  ) => void;
  selectedStatement?: FinancialStatementType;
  onSelectStatement?: (stmt: FinancialStatementType) => void;
  /** Opens one office's report (Data Health Check). */
  onOpenReport?: (officeId: string, year: string, statement: FinancialStatementType) => void;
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
  onClearOfficeYear,
  onTransferDivisionData,
  selectedStatement,
  onSelectStatement,
  onOpenReport,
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
                <span>{tw('Data & Offices')}</span>
                <TipsButton heading="Settings & Management">
                  <p>
                    {tw('Choose a section below: look up or export saved amounts (Data Bank), add or rename offices, check accounts and UACS codes (Accounts List), copy data between years or offices, or see the history of changes.')} Light/dark mode and text size are at the bottom of the left menu.
                  </p>
                </TipsButton>
              </h2>
            </div>
          </div>
        </div>

        {!IS_FUNDS_APP ? (
          <RegionSettingsGroups
            subTab={subTab}
            onSubTab={setSubTab}
            officeCount={divisions.length}
            accountCount={lineItems.length}
            showHealth={!!onOpenReport}
          />
        ) : (
        <>
        <div className="mt-4 space-y-3">
          <UpdateCheckCard />
          <DataBackupCard />
          <FinishedYearsCard />
          <DisplayOptionsCard />
        </div>

        {/* Options Sub-Tabs */}
        <div className="mt-4 grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-2">
          <button
            type="button"
            onClick={() => setSubTab('databank')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 text-center transition-colors cursor-pointer border ${
              subTab === 'databank'
                ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Data Bank</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('divisions')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 text-center transition-colors cursor-pointer border ${
              subTab === 'divisions'
                ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>{tw('Offices')} ({divisions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('lineItems')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 text-center transition-colors cursor-pointer border ${
              subTab === 'lineItems'
                ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Accounts List ({lineItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('transfer')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 text-center transition-colors cursor-pointer border ${
              subTab === 'transfer'
                ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Move or Copy Data</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 text-center transition-colors cursor-pointer border ${
              subTab === 'history'
                ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Change History</span>
          </button>

          {!IS_FUNDS_APP && onOpenReport && (
            <button
              type="button"
              onClick={() => setSubTab('health')}
              className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 text-center transition-colors cursor-pointer border ${
                subTab === 'health'
                  ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                  : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
              <span>Data Health Check</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubTab('download')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 text-center transition-colors cursor-pointer border ${
              subTab === 'download'
                ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>How to Install</span>
          </button>
        </div>
        </>
        )}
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
            onDeleteAll={() => setIsResetBenchmarkModalOpen(true)}
            onClearOfficeYear={onClearOfficeYear}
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

        {subTab === 'health' && onOpenReport && (
          <HealthCheckView
            divisions={divisions}
            lineItems={lineItems}
            dataStore={dataStore}
            onOpenReport={onOpenReport}
            onOpenTab={setSubTab}
          />
        )}

        {subTab === 'history' && (
          <ChangeHistoryView divisions={divisions} lineItems={lineItems} />
        )}

        {subTab === 'download' && (
          <div className="civic-card p-5 sm:p-7 space-y-6 transition-colors">
            <div className="flex items-start gap-3.5 pb-4 border-b border-th-border">
              <div className="p-2.5 bg-th-primary text-th-primary-fg rounded-xl shrink-0">
                <FolderDown className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xl font-bold text-th-text">How to Install</h3>
                <p className="text-base text-th-muted mt-1 leading-relaxed">
                  Follow these picture steps on a Windows computer. In each picture, click what is
                  circled in red.
                </p>
              </div>
            </div>

            <WindowsInstallSteps compact />

            {/* Developers only: run or build from the source code */}
            <details className="group rounded-xl border border-th-border bg-th-subtle/30">
              <summary className="cursor-pointer select-none list-none px-4 py-3 flex items-center gap-2 text-base font-bold text-th-text">
                <Terminal className="w-4 h-4 shrink-0 text-th-accent-text" />
                <span>For developers: run or build from the source code</span>
                <span className="ml-auto text-sm font-semibold text-th-muted group-open:hidden">Show</span>
                <span className="ml-auto text-sm font-semibold text-th-muted hidden group-open:inline">Hide</span>
              </summary>
              <div className="px-4 pb-4 space-y-4">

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

            <div className="flex items-center gap-2 text-xs text-th-muted">
              <Terminal className="w-4 h-4 shrink-0 text-th-accent-text" />
              <span>
                Tip: After the first <code className="font-mono text-th-text">npm install</code>, you only need <code className="font-mono text-th-text">npm run dev</code> (or your packaged <code className="font-mono text-th-text">.exe</code> / <code className="font-mono text-th-text">.app</code>) to open the app anytime.
              </span>
            </div>
              </div>
            </details>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Clearing All Saved Data */}
      <ConfirmModal
        isOpen={isResetBenchmarkModalOpen}
        title="Delete all saved data?"
        message={tw("This deletes every saved amount, for every office and every fiscal year. It cannot be undone. To keep a copy, click Cancel, then Export Data Bank first.")}
        confirmLabel="Yes, delete all data"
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

type SettingsGroup = 'data' | 'accounts' | 'offices';

const GROUP_OF: Record<OptionsSubTab, SettingsGroup> = {
  databank: 'data',
  history: 'data',
  health: 'data',
  transfer: 'data',
  download: 'data',
  lineItems: 'accounts',
  divisions: 'offices',
};

const GROUPS: { id: SettingsGroup; title: string; hint: string; first: OptionsSubTab; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'data', title: 'Your data', hint: 'Back up · Restore · Backup folder · Official data · Data Bank · Change history · Health check', first: 'databank', icon: Database },
  { id: 'accounts', title: 'Accounts', hint: 'Accounts list · What the statements list', first: 'lineItems', icon: Sliders },
  { id: 'offices', title: 'Offices & years', hint: 'Offices · Finished (locked) years', first: 'divisions', icon: Building2 },
];

/** Region VI Settings: three groups instead of many tabs. */
function RegionSettingsGroups({
  subTab,
  onSubTab,
  officeCount,
  accountCount,
  showHealth,
}: {
  subTab: OptionsSubTab;
  onSubTab: (t: OptionsSubTab) => void;
  officeCount: number;
  accountCount: number;
  showHealth: boolean;
}) {
  const group = GROUP_OF[subTab];
  const dataTabs: { id: OptionsSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'databank', label: 'Data Bank', icon: Database },
    { id: 'history', label: 'Change history', icon: History },
    ...(showHealth ? [{ id: 'health' as OptionsSubTab, label: 'Health check', icon: Stethoscope }] : []),
    { id: 'transfer', label: 'Move or copy data', icon: ArrowLeftRight },
  ];
  return (
    <div className="mt-4 space-y-4">
      <UpdateCheckCard />
      <div role="tablist" aria-label="Settings groups" className="grid gap-2.5 md:grid-cols-3">
        {GROUPS.map((g) => {
          const active = group === g.id;
          const Icon = g.icon;
          const count = g.id === 'accounts' ? ` (${accountCount})` : g.id === 'offices' ? ` (${officeCount})` : '';
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSubTab(g.first)}
              className={`min-h-[72px] px-4 py-3 rounded-xl text-left border-2 flex items-start gap-3 cursor-pointer transition-colors ${
                active
                  ? 'border-th-accent bg-th-accent-soft'
                  : 'border-th-border bg-th-subtle hover:bg-th-subtle-hover'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0 mt-0.5 text-th-accent-text" />
              <span className="min-w-0">
                <span className="block text-base font-bold text-th-text">
                  {g.title}
                  {count}
                </span>
                <span className="block text-sm text-th-muted leading-snug mt-0.5">{g.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {group === 'data' && (
        <div className="space-y-3">
          <DataBackupCard />
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Your data">
            {dataTabs.map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSubTab(t.id)}
                  className={`min-h-[44px] px-4 py-1.5 rounded-lg text-sm font-bold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                    active
                      ? 'bg-th-primary text-th-primary-fg border-th-primary dark:bg-th-accent dark:text-th-accent-fg dark:border-th-accent'
                      : 'bg-th-subtle text-th-text hover:bg-th-subtle-hover border-th-border'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {group === 'accounts' && <DisplayOptionsCard />}
      {group === 'offices' && <FinishedYearsCard />}
    </div>
  );
}
