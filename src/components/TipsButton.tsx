import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface TipsButtonProps {
  children: React.ReactNode;
  heading?: string;
  ariaLabel?: string;
  className?: string;
}

export const TipsButton: React.FC<TipsButtonProps> = ({
  children,
  heading = 'Tips',
  ariaLabel = 'Tips',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 12,
    width: 360,
  });

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const width = Math.min(400, vw - margin * 2);

    let left = rect.left;
    if (left + width > vw - margin) {
      left = vw - margin - width;
    }
    if (left < margin) {
      left = margin;
    }

    const popoverHeight = popoverRef.current?.offsetHeight || 200;
    let top = rect.bottom + 10;
    if (top + popoverHeight > vh - margin && rect.top - popoverHeight - 10 >= margin) {
      top = rect.top - popoverHeight - 10;
    }

    setCoords({ top, left, width });
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen]);

  return (
    <span className={`relative inline-flex items-center align-middle ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        className={`peer inline-flex items-center justify-center w-7 h-7 rounded-full border transition-all cursor-pointer ${
          isOpen
            ? 'bg-th-accent text-th-accent-fg border-th-accent shadow-xs'
            : 'bg-th-subtle text-th-muted hover:text-th-accent-fg hover:bg-th-accent border-th-border-strong hover:border-th-accent'
        }`}
      >
        <HelpCircle className="w-4 h-4" />
      </button>

      {!isOpen && (
        <span
          role="tooltip"
          className="pointer-events-none opacity-0 peer-hover:opacity-100 peer-focus-visible:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2.5 py-1 rounded-md bg-th-primary text-th-primary-fg text-xs font-bold whitespace-nowrap shadow-md z-50"
        >
          Tips
        </span>
      )}

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={heading}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
            }}
            onClick={() => setIsOpen(false)}
            className="fixed z-[120] p-4 bg-th-surface border border-th-border-strong rounded-2xl shadow-2xl text-left space-y-2.5 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-th-border">
              <span className="text-xs font-extrabold uppercase tracking-wider text-th-accent-text">
                {heading}
              </span>
              <span className="text-[11px] font-medium text-th-muted">
                Click anywhere to close
              </span>
            </div>
            <div className="space-y-2 text-sm font-normal text-th-text leading-relaxed">
              {children}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
};
