import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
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

type GuidePlatform = 'windows' | 'mac' | 'ios' | 'zip';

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
  const [copiedCmd, setCopiedCmd] = useState<'shortcut' | 'win' | 'mac' | null>(null);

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

  const handleCopyCommand = async (cmd: string, target: 'shortcut' | 'win' | 'mac') => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(target);
      window.setTimeout(() => {
        setCopiedCmd((curr) => (curr === target ? null : curr));
      }, 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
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

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs select-text"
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
                          onClick={() => setSelectedPlatform('zip')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-th-surface hover:bg-th-subtle border border-amber-500/60 text-th-text rounded-lg transition-colors cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>Or Build Real .exe / .app</span>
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
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'windows' as const, label: 'Windows PC', icon: Monitor },
                    { id: 'mac' as const, label: 'MacBook / Mac', icon: Laptop },
                    { id: 'ios' as const, label: 'iPad / iPhone', icon: Smartphone },
                    { id: 'zip' as const, label: 'Setup (.exe / .dmg)', icon: FolderOpen },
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

              {/* WINDOWS VISUAL STEPS */}
              {selectedPlatform === 'windows' && (
                <div className="space-y-3">
                  {/* Step 1 */}
                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          Look at the top-right corner of the address bar
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5 leading-relaxed">
                          In <strong className="text-th-text">Google Chrome</strong> or <strong className="text-th-text">Microsoft Edge</strong>, look for the tiny computer-with-arrow <strong className="text-th-text">Install</strong> icon on the right side of the website bar.
                        </p>
                      </div>
                    </div>

                    {/* Visual Mockup: Windows Chrome / Edge Window & Address Bar */}
                    <div className="rounded-lg bg-th-surface border border-th-border-strong overflow-hidden shadow-2xs">
                      {/* Windows Title Bar with Tab + Minimize/Maximize/Close on Top Right */}
                      <div className="flex items-center justify-between bg-th-subtle px-2.5 pt-1.5 border-b border-th-border">
                        <div className="px-3 py-1 rounded-t-md bg-th-surface border border-b-0 border-th-border text-[11px] font-semibold text-th-text flex items-center gap-1.5">
                          <img src="/deped-logo.svg" alt="" className="w-3.5 h-3.5 rounded-full bg-white" />
                          <span>DepEd Region VI FS</span>
                        </div>
                        <div className="flex items-center gap-3 pb-1 pr-1 text-[11px] text-th-muted select-none">
                          <span aria-hidden="true">─</span>
                          <span aria-hidden="true">□</span>
                          <span aria-hidden="true">✕</span>
                        </div>
                      </div>

                      {/* Windows Browser Address Bar */}
                      <div className="p-2.5 space-y-2">
                        <div className="flex items-center gap-2 bg-th-subtle rounded-md px-2.5 py-1.5 border border-th-border">
                          <div className="flex items-center gap-1.5 text-xs text-th-muted shrink-0 select-none">
                            <span>←</span>
                            <span>→</span>
                            <span>↻</span>
                          </div>
                          <div className="flex-1 text-[11px] font-mono text-th-muted truncate px-2 bg-th-surface rounded py-0.5 border border-th-border">
                            http://localhost:3000
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="px-2.5 py-1 rounded bg-th-accent text-th-accent-fg text-[11px] font-bold inline-flex items-center gap-1 ring-2 ring-th-accent/35">
                              <Download className="w-3 h-3" />
                              <span>Install</span>
                            </span>
                            <span className="text-th-muted font-bold text-sm px-1">⋮</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-th-muted leading-relaxed">
                          <strong className="text-th-text">Can&apos;t find the Install icon?</strong> Click the three dots <strong className="text-th-text">⋮</strong> → <strong className="text-th-text">Cast, save, and share</strong> → <strong className="text-th-text">Create shortcut…</strong> → tick <strong className="text-th-text">Open as window</strong> (works on any URL, even <code className="font-mono">Not secure</code>!). Or make sure you opened <code className="font-mono text-th-text">http://localhost:3000</code>.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          Click &ldquo;Install&rdquo; in the little box that pops up
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5">
                          A small question box will ask if you want to install <strong className="text-th-text">DepEd Region VI Financial Statement System</strong>. Click the blue button!
                        </p>
                      </div>
                    </div>

                    {/* Visual Mockup: Windows Install Popup */}
                    <div className="max-w-xs mx-auto rounded-lg bg-th-surface border border-th-border-strong p-3.5 shadow-sm flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src="/deped-logo.svg"
                          alt=""
                          className="w-8 h-8 rounded-md bg-white p-0.5 border border-th-border shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-th-text truncate">DepEd RO6 FS</div>
                          <div className="text-[10px] text-th-muted">Install this site as an app?</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-1 rounded text-[11px] text-th-muted border border-th-border">
                          Cancel
                        </span>
                        <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-th-accent text-th-accent-fg flex items-center gap-1">
                          <MousePointerClick className="w-3 h-3" />
                          <span>Install</span>
                        </span>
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
                          Done! Double-click the new icon on your Windows Desktop
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5 leading-relaxed">
                          It puts a real <strong className="text-th-text">DepEd RO6 FS</strong> app icon on your Windows Desktop, Taskbar, and Start Menu. No black batch window, and it even works when your internet is off!
                        </p>
                      </div>
                    </div>
                    <div className="rounded-lg bg-th-surface border border-th-border-strong overflow-hidden max-w-xs mx-auto shadow-2xs">
                      <div className="p-3 flex items-center justify-center">
                        <div className="px-3 py-2 rounded-md hover:bg-th-subtle flex flex-col items-center gap-1">
                          <img
                            src="/deped-logo.svg"
                            alt=""
                            className="w-9 h-9 rounded-md bg-white p-1 border border-th-border"
                          />
                          <span className="text-[11px] font-bold text-th-text">DepEd RO6 FS</span>
                        </div>
                      </div>
                      {/* Windows Taskbar Strip */}
                      <div className="px-3 py-1.5 bg-th-subtle border-t border-th-border flex items-center justify-between text-[10px] text-th-muted">
                        <div className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-xs bg-th-accent/20 border border-th-accent/50 inline-flex items-center justify-center font-bold text-th-accent-text">
                            ⊞
                          </span>
                          <span className="w-4 h-4 rounded-xs bg-white p-0.5 border border-th-accent inline-flex items-center justify-center">
                            <img src="/deped-logo.svg" alt="" className="w-full h-full" />
                          </span>
                        </div>
                        <span className="font-mono">Windows Taskbar</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-th-subtle/50 border border-th-border text-[11px] text-th-muted leading-relaxed">
                    <strong className="text-th-text">Zero-Block Advantage:</strong> Installing through Chrome or Edge from the hosted web app works even if Windows 11 <strong className="text-th-text">Smart App Control</strong> blocks unsigned <code className="font-mono">.exe</code> files. Want a traditional <code className="font-mono">C:\Program Files\</code> installer wizard instead? Click the{' '}
                    <button
                      type="button"
                      onClick={() => setSelectedPlatform('zip')}
                      className="underline font-bold text-th-accent-text cursor-pointer"
                    >
                      Setup (.exe / .dmg)
                    </button>{' '}
                    tab above.
                  </div>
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

              {/* DOWNLOADED ZIP / REAL .EXE / .APP INSTALLER STEPS */}
              {selectedPlatform === 'zip' && (
                <div className="space-y-3">
                  {/* Easiest: Download Pre-Built Installer */}
                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border-2 border-emerald-400/60 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-emerald-600 text-white">
                        Easiest · Real Setup Wizard (.exe / .dmg)
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href="https://github.com/michaelalim/Revamped-version/releases/latest"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" />
                          <span>Download Installer</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                        <a
                          href="https://github.com/michaelalim/Revamped-version/actions/workflows/build-desktop.yml"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-th-surface hover:bg-th-subtle-hover border border-th-border-strong text-th-text text-xs font-bold transition-colors"
                        >
                          <span>Actions</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>
                    </div>
                    <h4 className="text-sm font-bold text-th-text">
                      Download the Ready-Made Installer (Installs into Program Files)
                    </h4>
                    <ol className="text-xs text-th-muted leading-relaxed space-y-1 list-decimal list-inside">
                      <li>
                        Push or sync these updates to your <code className="font-mono text-th-text font-semibold">main</code> branch on GitHub (or open <strong className="text-th-text">Actions → Run workflow</strong>) and wait <strong className="text-th-text">~3 minutes</strong> for GitHub&apos;s cloud builder to finish.
                      </li>
                      <li>
                        Click <strong className="text-th-text">Download Installer</strong> above to get <code className="font-mono text-th-text font-semibold">DepEd-RO6-Financial-Statements-Windows-Setup-1.0.0.exe</code> (Windows) or <code className="font-mono text-th-text font-semibold">.dmg</code> (Mac)—<strong className="text-th-text">no Node.js or Command Prompt needed</strong>.
                      </li>
                      <li>
                        Double-click the <code className="font-mono text-th-text">.exe</code>, accept the Windows Administrator prompt, and it installs into <code className="font-mono text-th-text">C:\Program Files\DepEd Region VI Financial Statements\</code> with Desktop &amp; Start Menu shortcuts.
                      </li>
                    </ol>
                    <div className="p-2.5 rounded-lg bg-th-surface/90 border border-th-border text-[11px] text-th-muted leading-relaxed space-y-1">
                      <div>
                        <strong className="text-th-text">Windows SmartScreen:</strong> Because this community build is unsigned, Windows may ask &ldquo;Windows protected your PC&rdquo; — click <strong className="text-th-text">More info → Run anyway</strong>.
                      </div>
                      <div>
                        <strong className="text-th-text">Strict Windows 11 Smart App Control:</strong> If your PC still blocks unsigned <code className="font-mono">.exe</code> files, open{' '}
                        <a
                          href="https://ais-pre-goopf3mzrtfplx75npp7go-1017767059581.asia-east1.run.app"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline font-bold text-th-accent-text"
                        >
                          the live web app
                        </a>{' '}
                        in Google Chrome or Microsoft Edge and use the{' '}
                        <button
                          type="button"
                          onClick={() => setSelectedPlatform('windows')}
                          className="underline font-bold text-th-accent-text cursor-pointer"
                        >
                          Windows PC
                        </button>{' '}
                        browser install instead (zero Windows blocks).
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-th-subtle/60 border border-th-border text-xs text-th-muted leading-relaxed">
                    <strong className="text-th-text">Building yourself from the GitHub ZIP folder?</strong>{' '}
                    If you downloaded the source code ZIP instead of the installer above, follow these 3 steps to package it locally:
                  </div>

                  {/* Step 1 */}
                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-th-text">
                        Unzip the downloaded folder and open it
                      </h4>
                      <p className="text-xs text-th-muted mt-0.5">
                        Make sure <strong className="text-th-text">Node.js</strong> is installed on your computer. Open a terminal inside the unzipped folder (on Windows, click the folder&apos;s address bar, type <code className="font-mono text-th-text">cmd</code>, and press Enter).
                      </p>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-th-primary text-th-primary-fg text-xs font-extrabold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-th-text">
                          Easiest: Create a Desktop App Icon in 1 Second (No Big Download!)
                        </h4>
                        <p className="text-xs text-th-muted mt-0.5 leading-relaxed">
                          Paste this command and press Enter. It builds a clickable <strong className="text-th-text">DepEd Region VI Financial Statements</strong> icon on your Desktop (Windows) or <code className="font-mono text-th-text">.app</code> (Mac) with no black batch window!
                        </p>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300/70 dark:border-emerald-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-900 dark:text-emerald-200">
                          Recommended (Windows &amp; Mac · 0 MB Extra Download)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyCommand('npm install && npm run desktop:app', 'shortcut')
                          }
                          className="px-2 py-1 rounded-md bg-th-surface hover:bg-th-subtle-hover border border-th-border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCmd === 'shortcut' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <code className="block text-[11px] font-mono bg-th-surface px-2.5 py-2 rounded-lg text-th-text break-all">
                        npm install &amp;&amp; npm run desktop:app
                      </code>
                    </div>

                    <div className="pt-1 space-y-2">
                      <div className="text-[11px] font-bold text-th-muted">
                        Or build a full offline installer into <code className="font-mono text-th-text">desktop/release/</code> (requires good internet for ~110 MB download):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-xl bg-th-surface border border-th-border-strong space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-th-text">
                              Windows (.exe)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyCommand('npm install && npm run desktop:win', 'win')
                              }
                              className="px-2 py-1 rounded-md bg-th-subtle hover:bg-th-subtle-hover border border-th-border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedCmd === 'win' ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Copied!</span>
                                </>
                              ) : (
                                <>
                                  <ClipboardCopy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                          <code className="block text-[11px] font-mono bg-th-subtle px-2.5 py-2 rounded-lg text-th-text break-all">
                            npm install &amp;&amp; npm run desktop:win
                          </code>
                        </div>

                        <div className="p-3 rounded-xl bg-th-surface border border-th-border-strong space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-th-text">
                              Mac (.app)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyCommand('npm install && npm run desktop:mac', 'mac')
                              }
                              className="px-2 py-1 rounded-md bg-th-subtle hover:bg-th-subtle-hover border border-th-border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedCmd === 'mac' ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Copied!</span>
                                </>
                              ) : (
                                <>
                                  <ClipboardCopy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                          <code className="block text-[11px] font-mono bg-th-subtle px-2.5 py-2 rounded-lg text-th-text break-all">
                            npm install &amp;&amp; npm run desktop:mac
                          </code>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300/70 dark:border-emerald-800 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-th-text">
                        Double-click your new Desktop app icon!
                      </h4>
                      <p className="text-xs text-th-muted mt-0.5 leading-relaxed">
                        With <code className="font-mono text-th-text">desktop:app</code>, the <strong className="text-th-text">DepEd Region VI Financial Statements</strong> icon appears straight on your Desktop! (If you used <code className="font-mono text-th-text">desktop:win</code> or <code className="font-mono text-th-text">desktop:mac</code>, open <code className="font-mono text-th-text">desktop/release/</code> to find your <code className="font-mono text-th-text">.exe</code> or <code className="font-mono text-th-text">.app</code>.)
                      </p>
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
        </div>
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
