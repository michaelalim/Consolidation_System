import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { WindowsInstallSteps } from './HowToInstallView';
import {
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderOpen,
  Laptop,
  Monitor,
  MousePointerClick,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

type GuidePlatform = 'windows' | 'mac' | 'ios';

export const PWAInstallButton: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isMacOS,
    isInIframe,
    isSecureContext,
    currentHost,
    install,
  } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<GuidePlatform>('windows');

  useEffect(() => {
    if (isIOS) {
      setSelectedPlatform('ios');
    } else if (isMacOS) {
      setSelectedPlatform('mac');
    } else {
      setSelectedPlatform('windows');
    }
  }, [isIOS, isMacOS]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg text-left flex items-center gap-2.5 transition-colors duration-150 cursor-pointer text-th-primary-fg/85 hover:bg-white/10 hover:text-th-primary-fg"
        title="Turn this website into a real app icon you can double-click anytime"
      >
        <Download className="w-4 h-4 shrink-0 text-th-primary-fg/75" />
        <span className="text-xs font-semibold leading-snug truncate">
          Install Desktop App
        </span>
      </button>

      {showGuideModal && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs select-text"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-th-surface border-2 border-th-border-strong rounded-2xl shadow-2xl overflow-hidden text-th-text"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-th-primary text-th-primary-fg flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0 shadow-xs flex items-center justify-center">
                  <img
                    src="/deped-logo.svg"
                    alt="DepEd Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-bold leading-tight">
                    Turn This Into a Real App Icon!
                  </h3>
                  <p className="text-xs text-th-primary-fg/80 mt-0.5">
                    Follow these easy picture steps — no messy black command window needed.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-th-primary-fg/80 hover:text-th-primary-fg hover:bg-white/15 cursor-pointer shrink-0"
                aria-label="Close install guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
              {/* Preview Frame Helper */}
              {isInIframe && (
                <div className="p-4 rounded-xl bg-th-accent-soft border-2 border-th-accent/40 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-th-accent text-th-accent-fg text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      !
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-sm font-bold text-th-text">
                        First: Pop this page out into its own browser tab!
                      </div>
                      <p className="text-xs text-th-muted leading-relaxed">
                        Right now you are looking at the app inside a small preview box, so the browser hides its <strong className="text-th-text">Install</strong> button. Click the blue button below to open it full-screen first:
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-0.5">
                        <a
                          href={typeof window !== 'undefined' ? window.location.href : '/'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-xl shadow-xs transition-colors"
                        >
                          <ExternalLink className="w-4 h-4 shrink-0" />
                          <span>Open App in New Tab</span>
                        </a>
                        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-th-muted">
                          <span className="px-2 py-1 rounded-md bg-th-surface border border-th-border">
                            Preview Box
                          </span>
                          <span>→</span>
                          <span className="px-2 py-1 rounded-md bg-th-surface border border-th-accent text-th-accent-text font-bold">
                            Full Browser Tab
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Not Secure LAN IP Helper (e.g. 10.x.x.x:3000 instead of localhost:3000) */}
              {!isSecureContext && !isInIframe && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400/70 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      !
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-sm font-bold text-amber-950 dark:text-amber-100">
                        Why Chrome says &ldquo;Not secure&rdquo; and hides the Install button
                      </div>
                      <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                        You opened the app using a network number (<code className="font-mono font-bold">{currentHost || 'IP:3000'}</code>). Chrome only shows the automatic <strong className="font-bold">Install</strong> button on <code className="font-mono font-bold">localhost:3000</code> or <code className="font-mono font-bold">https://</code> websites!
                      </p>
                      <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
                        <div>
                          <strong className="font-bold">Fix 1 (Same Computer):</strong> Open{' '}
                          <a
                            href="http://localhost:3000"
                            className="underline font-mono font-bold text-amber-950 dark:text-amber-100"
                          >
                            http://localhost:3000
                          </a>{' '}
                          instead — Chrome trusts <code className="font-mono">localhost</code> and the Install icon will appear!
                        </div>
                        <div>
                          <strong className="font-bold">Fix 2 (Works Right Here):</strong> Click <strong className="font-bold">⋮</strong> (top-right) → <strong className="font-bold">Cast, save, and share</strong> → <strong className="font-bold">Create shortcut…</strong> → check <strong className="font-bold">Open as window</strong> → <strong className="font-bold">Create</strong>!
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href="http://localhost:3000"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg shadow-xs transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>Switch to localhost:3000</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setSelectedPlatform('windows')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-th-surface hover:bg-th-subtle border border-amber-500/60 text-th-text rounded-lg transition-colors cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>Or use the Windows installer</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Instant 1-Click Install Banner when browser supports direct prompt */}
              {isInstallable && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-400/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>Ready for 1-Click Install!</span>
                    </div>
                    <p className="text-xs text-emerald-800 dark:text-emerald-300">
                      Your browser is ready right now. Just click the green button!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Now</span>
                  </button>
                </div>
              )}

              {/* Device Picker Tabs */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-th-muted mb-2">
                  Pick What You Are Using:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'windows' as const, label: 'Windows PC', icon: Monitor },
                    { id: 'mac' as const, label: 'MacBook / Mac', icon: Laptop },
                    { id: 'ios' as const, label: 'iPad / iPhone', icon: Smartphone },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = selectedPlatform === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSelectedPlatform(tab.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          active
                            ? 'bg-th-primary text-th-primary-fg border-th-primary shadow-xs'
                            : 'bg-th-subtle text-th-text border-th-border hover:bg-th-subtle-hover'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* WINDOWS: the same picture guide as the How to Install page */}
              {selectedPlatform === 'windows' && (
                <div className="space-y-3">
                  <p className="text-base text-th-text leading-relaxed">
                    Follow these steps on your Windows computer. In each picture, click what is circled in red.
                  </p>
                  <WindowsInstallSteps compact />
                </div>
              )}

              {/* MACOS VISUAL STEPS */}
              {selectedPlatform === 'mac' && (
                <div className="space-y-3">
                  {/* Step 1 */}
                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          In Safari: Click &ldquo;File&rdquo; → &ldquo;Add to Dock…&rdquo;
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5 leading-relaxed">
                          Look at the very top bar of your Mac screen, click <strong className="text-th-text">File</strong>, and pick <strong className="text-th-text">Add to Dock…</strong>. (If you use <strong className="text-th-text">Chrome</strong>, click the <strong className="text-th-text">Install</strong> button in the address bar instead!)
                        </p>
                      </div>
                    </div>

                    {/* Visual Mockup: Mac Menu Bar */}
                    <div className="rounded-xl bg-th-surface border border-th-border-strong p-3 shadow-2xs space-y-1.5">
                      <div className="flex items-center gap-4 px-3 py-1.5 rounded-lg bg-th-subtle border border-th-border text-xs font-semibold text-th-text">
                        <span>Safari</span>
                        <span className="px-2 py-0.5 rounded bg-th-accent text-th-accent-fg font-bold">
                          File
                        </span>
                        <span className="text-th-muted">Edit</span>
                        <span className="text-th-muted">View</span>
                      </div>
                      <div className="ml-12 w-52 rounded-lg bg-th-surface border border-th-border-strong p-1.5 shadow-sm text-xs space-y-1">
                        <div className="px-2.5 py-1 text-th-muted">New Window</div>
                        <div className="px-2.5 py-1.5 rounded-md bg-th-accent text-th-accent-fg font-bold flex items-center justify-between">
                          <span>Add to Dock…</span>
                          <MousePointerClick className="w-3.5 h-3.5" />
                        </div>
                        <div className="px-2.5 py-1 text-th-muted">Print…</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-2">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          Click &ldquo;Add&rdquo; to create your <code className="font-mono">.app</code> file
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5 leading-relaxed">
                          Your Mac will save a real <strong className="text-th-text">DepEd RO6 FS.app</strong> icon right into your <strong className="text-th-text">Applications</strong> folder and onto your bottom Dock!
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300/70 dark:border-emerald-800 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          Click the icon in your Dock anytime to open!
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5">
                          It opens in its own clean window just like any Mac app, and keeps your saved reports offline.
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-center pt-1">
                      <div className="px-5 py-2 rounded-2xl bg-th-surface border border-th-border-strong shadow-xs flex items-center gap-3">
                        <span className="w-8 h-8 rounded-lg bg-th-subtle border border-th-border" />
                        <div className="flex flex-col items-center">
                          <img
                            src="/deped-logo.svg"
                            alt=""
                            className="w-10 h-10 rounded-xl bg-white p-1 border-2 border-th-accent shadow-xs"
                          />
                          <span className="text-[10px] font-bold text-th-accent-text mt-1">
                            DepEd RO6 FS.app
                          </span>
                        </div>
                        <span className="w-8 h-8 rounded-lg bg-th-subtle border border-th-border" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* IPAD / IPHONE VISUAL STEPS */}
              {selectedPlatform === 'ios' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-2.5">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          Tap the Share button in Safari
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5">
                          Look for the square box with an arrow pointing up.
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-center">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-th-surface border border-th-border-strong text-xs font-bold text-th-accent-text">
                        <Share className="w-4 h-4" />
                        <span>Share</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-2.5">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          Scroll down and tap &ldquo;Add to Home Screen&rdquo;
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5">
                          Then tap <strong className="text-th-text">Add</strong> in the top-right corner!
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-center">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-th-surface border border-th-border-strong text-xs font-bold text-th-text">
                        <PlusSquare className="w-4 h-4 text-th-accent-text" />
                        <span>Add to Home Screen</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Grade-7 Friendly Quick Guide: How to Operate the App Once It Opens */}
              <div className="pt-4 border-t border-th-border space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-th-accent-text shrink-0" />
                  <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-th-text">
                    Once You Open the App — 4 Easy Steps to Use It
                  </h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {[
                    {
                      num: '1',
                      title: 'Pick Office & Year',
                      desc: 'Use the top bar to pick the DepEd office, year, and which of the 5 reports you want.',
                    },
                    {
                      num: '2',
                      title: 'Add Numbers',
                      desc: 'Type amounts directly or click Upload Excel to load a spreadsheet automatically.',
                    },
                    {
                      num: '3',
                      title: 'Check the Math',
                      desc: 'Tap Checks at the top-right to make sure everything balances with zero errors.',
                    },
                    {
                      num: '4',
                      title: 'Save or Print',
                      desc: 'View one office or all offices combined, then click Export Excel or Print.',
                    },
                  ].map((item) => (
                    <div
                      key={item.num}
                      className="p-3 rounded-xl bg-th-subtle/50 border border-th-border space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-th-primary text-th-primary-fg text-[11px] font-extrabold flex items-center justify-center shrink-0">
                          {item.num}
                        </span>
                        <span className="text-xs font-bold text-th-text">{item.title}</span>
                      </div>
                      <p className="text-[11px] text-th-muted leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-th-subtle border-t border-th-border flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-th-muted">
                All numbers stay saved safely on your device, even offline.
              </span>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 text-xs font-bold bg-th-primary text-th-primary-fg hover:opacity-95 rounded-xl cursor-pointer"
              >
                Got It!
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 no-print flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Local saved data is active.</span>
    </div>
  );
};
