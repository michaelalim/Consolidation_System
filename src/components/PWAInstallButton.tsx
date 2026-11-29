import React, { useState } from 'react';
import { Download, ExternalLink, Laptop, X, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isMacOS, isInIframe, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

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
        title="Install as a Desktop Application (.app / Windows App) without using a batch file"
      >
        <Download className="w-4 h-4 shrink-0 text-th-primary-fg/75" />
        <span className="text-xs font-semibold leading-snug truncate">
          Install Desktop App
        </span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs select-text"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-lg bg-th-surface border-2 border-th-border-strong rounded-2xl shadow-2xl overflow-hidden text-th-text"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-th-subtle border-b border-th-border flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-th-primary text-th-primary-fg border border-th-border-strong shrink-0">
                  <Laptop className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-th-text">
                    Run as a Real Desktop App
                  </h3>
                  <p className="text-xs text-th-muted mt-0.5">
                    Create a Windows Application or macOS .app without any .bat batch file.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-surface border border-transparent hover:border-th-border-strong cursor-pointer shrink-0"
                aria-label="Close install guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              {isInIframe && (
                <div className="p-3.5 rounded-xl bg-th-subtle border border-th-border-strong space-y-2.5">
                  <p className="text-xs text-th-text leading-relaxed">
                    Because this preview is inside a frame, your browser hides the one-click install button here. Open the app in its own browser tab first:
                  </p>
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover rounded-lg shadow-2xs transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Open App in Browser Tab</span>
                  </a>
                </div>
              )}

              {isIOS ? (
                <div className="p-4 rounded-xl bg-th-subtle/60 border border-th-border space-y-1.5">
                  <div className="font-bold text-th-text">iPhone / iPad (Safari)</div>
                  <p className="text-xs text-th-muted leading-relaxed">
                    1. Tap the <strong className="text-th-text">Share</strong> button in Safari&apos;s toolbar.
                    <br />
                    2. Scroll down and tap <strong className="text-th-text">Add to Home Screen</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className={`p-3.5 rounded-xl border ${!isMacOS ? 'bg-th-subtle/80 border-th-border-strong' : 'bg-th-subtle/40 border-th-border'}`}>
                    <div className="font-bold text-th-text text-xs uppercase tracking-wide mb-1">
                      Windows (Creates a Standalone Application — No .bat Window)
                    </div>
                    <p className="text-xs text-th-muted leading-relaxed">
                      In <strong className="text-th-text">Chrome</strong> or <strong className="text-th-text">Microsoft Edge</strong>, click the <strong className="text-th-text">Install</strong> icon in the right side of the address bar (or menu <strong className="text-th-text">⋮ → Cast, save, and share → Install page as app…</strong>). It adds a real app icon to your Desktop and Start Menu that works offline.
                    </p>
                  </div>

                  <div className={`p-3.5 rounded-xl border ${isMacOS ? 'bg-th-subtle/80 border-th-border-strong' : 'bg-th-subtle/40 border-th-border'}`}>
                    <div className="font-bold text-th-text text-xs uppercase tracking-wide mb-1">
                      macOS (Creates a Real .app Bundle)
                    </div>
                    <p className="text-xs text-th-muted leading-relaxed">
                      In <strong className="text-th-text">Safari</strong>, click <strong className="text-th-text">File → Add to Dock…</strong>. In <strong className="text-th-text">Chrome / Edge</strong>, click the <strong className="text-th-text">Install</strong> icon in the address bar. Both create a genuine <strong className="text-th-text">DepEd RO6 FS.app</strong> file you can double-click anytime.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-th-subtle/40 border border-th-border">
                    <div className="font-bold text-th-text text-xs uppercase tracking-wide mb-1">
                      Packaging a Downloaded ZIP into .exe or .app
                    </div>
                    <p className="text-xs text-th-muted leading-relaxed">
                      Downloaded project ZIPs start as web source code (which is why launchers use a <code className="font-mono text-th-text">.bat</code> script). To build an offline standalone <code className="font-mono text-th-text">.exe</code> or <code className="font-mono text-th-text">.app</code> installer from the ZIP, open the <code className="font-mono text-th-text">desktop/</code> folder and run <code className="font-mono text-th-text">npm install &amp;&amp; npm run build:win</code> (Windows) or <code className="font-mono text-th-text">npm run build:mac</code> (macOS).
                    </p>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-th-border">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="px-4 py-2 text-xs font-bold bg-th-subtle hover:bg-th-subtle-hover border border-th-border-strong rounded-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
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
