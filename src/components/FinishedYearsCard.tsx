import React from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { setYearLocked, useLockedYears } from '../utils/lockedYears';
import { useYearRange } from '../utils/yearUtils';

/** Settings → Finished years: lock a year so its saved amounts can't be changed by accident. */
export const FinishedYearsCard: React.FC = () => {
  const years = useYearRange();
  const locked = useLockedYears();
  return (
    <section aria-label="Finished years" className="rounded-xl border border-th-border bg-th-subtle/60 px-4 py-3 space-y-2.5">
      <div>
        <div className="text-base font-bold text-th-text flex items-center gap-2">
          <Lock className="w-5 h-5 shrink-0 text-th-accent-text" />
          Finished years
        </div>
        <div className="text-sm text-th-muted mt-0.5">
          Lock a year once it is final. Its amounts can't be typed over, uploaded over, moved or deleted until you
          unlock it. Locks are shared through backups.
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {years.map((y) => {
          const isLocked = locked.has(y);
          return (
            <button
              key={y}
              type="button"
              aria-pressed={isLocked}
              onClick={() => setYearLocked(y, !isLocked)}
              title={isLocked ? `FY ${y} is locked. Click to unlock.` : `Click to lock FY ${y}.`}
              className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg text-sm font-bold border cursor-pointer transition-colors ${
                isLocked
                  ? 'bg-th-accent text-th-accent-fg border-th-accent'
                  : 'bg-th-surface text-th-text border-th-border-strong hover:bg-th-subtle-hover'
              }`}
            >
              {isLocked ? <Lock className="w-4 h-4" /> : <LockOpen className="w-4 h-4" />}
              FY {y} · {isLocked ? 'Locked' : 'Open'}
            </button>
          );
        })}
      </div>
    </section>
  );
};
