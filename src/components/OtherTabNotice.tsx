import React, { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';

/**
 * Region VI app (web version): two tabs of the app would each save their own amounts, and the last
 * one to save would wipe out the other's work. So only the newest tab is used: an older tab is
 * covered by this notice (typing there is not possible) until "Use this tab instead" is clicked,
 * which reloads it with the latest saved amounts and makes it the one in use.
 */
const CHANNEL = 'deped-ro6-tabs';

export const OtherTabNotice: React.FC = () => {
  const [otherTabOpen, setOtherTabOpen] = useState(false);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(CHANNEL);
    // A newly opened tab says hello; every older tab then steps aside.
    channel.onmessage = (e) => {
      if (e.data === 'hello') setOtherTabOpen(true);
    };
    channel.postMessage('hello');
    return () => channel.close();
  }, []);

  // While stepped aside, no key reaches the app behind the notice (a box that had the cursor included)
  useEffect(() => {
    if (!otherTabOpen) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    const block = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('[data-other-tab-notice]')) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', block, true);
    return () => window.removeEventListener('keydown', block, true);
  }, [otherTabOpen]);

  if (!otherTabOpen) return null;
  return (
    <div className="no-print fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4">
      <div data-other-tab-notice="" role="alertdialog" aria-modal="true" aria-labelledby="other-tab-title" className="w-full max-w-lg rounded-2xl bg-th-surface border border-th-border-strong shadow-2xl p-6">
        <div className="flex items-start gap-3">
          <Copy className="w-7 h-7 text-th-accent-text shrink-0" />
          <div className="min-w-0">
            <h2 id="other-tab-title" className="text-xl font-bold text-th-text">
              This app is open in another tab
            </h2>
            <p className="text-base text-th-muted mt-2">
              Use that tab, so your amounts are not saved twice. You can close this one.
            </p>
          </div>
        </div>
        <div className="flex justify-end mt-5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-4 rounded-lg border border-th-border-strong bg-th-surface hover:bg-th-subtle-hover text-base font-bold text-th-text cursor-pointer"
          >
            Use this tab instead
          </button>
        </div>
      </div>
    </div>
  );
};
