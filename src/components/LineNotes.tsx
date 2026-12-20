import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, MessageSquarePlus, Pencil, StickyNote, X } from 'lucide-react';
import { IS_FUNDS_APP } from '../appVariant';
import { CONSOLIDATED_SCOPE, LineNote, saveLineNote, useAllLineNotes, useLineNotes } from '../utils/lineNotes';

/**
 * Notes on an account of a report (screen only). The report wraps its statement in
 * <LineNoteProvider>; each account name is followed by <LineNoteMark>. Pointing at an
 * account shows a small note button; a saved note shows as an amber "Note" tag whose text
 * appears on pointing or clicking.
 * Region VI app only for now.
 */
interface OfficeNote {
  officeId: string;
  officeName: string;
  text: string;
}
interface Ctx {
  notes: Record<string, LineNote>;
  open: (itemId: string, name: string) => void;
  /** Consolidated report only: the offices' own notes on each account. */
  officeNotes?: Record<string, OfficeNote[]>;
  onOpenOffice?: (officeId: string) => void;
}
const LineNoteContext = createContext<Ctx | null>(null);

interface ProviderProps {
  year: string;
  /** An office id, or CONSOLIDATED_SCOPE for the consolidated report. */
  scope: string;
  /** Shown in the note window, for example "Iloilo City Division". */
  reportName: string;
  /** Consolidated report: office names, to show the offices' own notes beside its accounts. */
  officeNames?: Record<string, string>;
  /** Consolidated report: opens one office's report. */
  onOpenOffice?: (officeId: string) => void;
  children: React.ReactNode;
}

export const LineNoteProvider: React.FC<ProviderProps> = (props) =>
  IS_FUNDS_APP ? <>{props.children}</> : <RegionLineNoteProvider {...props} />;

const RegionLineNoteProvider: React.FC<ProviderProps> = ({ year, scope, reportName, officeNames, onOpenOffice, children }) => {
  const notes = useLineNotes(year, scope);
  const all = useAllLineNotes();
  const [editing, setEditing] = useState<{ itemId: string; name: string } | null>(null);
  // On the consolidated report, gather each account's notes from the offices' own reports
  let officeNotes: Record<string, OfficeNote[]> | undefined;
  if (officeNames && scope === CONSOLIDATED_SCOPE) {
    officeNotes = {};
    Object.entries(all[year] || {}).forEach(([officeId, perItem]) => {
      if (officeId === CONSOLIDATED_SCOPE || !(officeId in officeNames)) return;
      Object.entries(perItem || {}).forEach(([itemId, n]) => {
        (officeNotes![itemId] ||= []).push({ officeId, officeName: officeNames[officeId], text: n.text });
      });
    });
    // Same order as the office list
    const rank = Object.keys(officeNames);
    Object.values(officeNotes).forEach((list) => list.sort((a, b) => rank.indexOf(a.officeId) - rank.indexOf(b.officeId)));
  }
  return (
    <LineNoteContext.Provider
      value={{ notes, open: (itemId, name) => setEditing({ itemId, name }), officeNotes, onOpenOffice }}
    >
      {children}
      {editing && (
        <LineNoteDialog
          accountName={editing.name}
          reportName={reportName}
          year={year}
          initial={notes[editing.itemId]?.text || ''}
          hasNote={Boolean(notes[editing.itemId])}
          onSave={(text) => saveLineNote(year, scope, editing.itemId, text)}
          onClose={() => setEditing(null)}
        />
      )}
    </LineNoteContext.Provider>
  );
};

/** Goes right after an account name on a statement. */
export const LineNoteMark: React.FC<{ itemId: string; name: string }> = ({ itemId, name }) => {
  const ctx = useContext(LineNoteContext);
  if (!ctx) return null;
  const fromOffices = ctx.officeNotes?.[itemId];
  // The consolidated report's own note (or its add button) stays beside the offices' notes
  return (
    <>
      {fromOffices && fromOffices.length > 0 && (
        <OfficeNotesTag itemId={itemId} name={name} notes={fromOffices} onOpenOffice={ctx.onOpenOffice} />
      )}
      <OwnNoteMark itemId={itemId} name={name} ctx={ctx} />
    </>
  );
};

const OwnNoteMark: React.FC<{ itemId: string; name: string; ctx: Ctx }> = ({ itemId, name, ctx }) => {
  const note = ctx.notes[itemId];
  if (!note) {
    return (
      <button
        type="button"
        onClick={() => ctx.open(itemId, name)}
        title="Add a note to this account (not printed)"
        aria-label={`Add a note to ${name}`}
        className="line-note-add no-print ml-1.5 inline-flex align-middle p-0.5 rounded text-th-muted hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
      >
        <MessageSquarePlus className="w-4 h-4" />
      </button>
    );
  }
  return <SavedNote itemId={itemId} name={name} text={note.text} onEdit={() => ctx.open(itemId, name)} />;
};

/**
 * A saved note stays out of the way: an amber "Note" tag beside the account name. Pointing at
 * it shows the note in a small box over the statement; clicking keeps the box open. The box
 * floats, so the rows never move.
 */
function useNotePopover() {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!pinned) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setPinned(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinned(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [pinned]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  return {
    show: pinned || hover,
    wrapRef,
    togglePin: () => setPinned((p) => !p),
    close: () => {
      setPinned(false);
      setHover(false);
    },
    enter: () => {
      window.clearTimeout(closeTimer.current);
      setHover(true);
    },
    leave: () => {
      closeTimer.current = window.setTimeout(() => setHover(false), 200);
    },
  };
}

/**
 * Consolidated report: the offices wrote notes on this account in their own reports. A quiet
 * blue tag ("2 office notes"); pointing at or clicking it lists them. Not printed.
 */
const OfficeNotesTag: React.FC<{
  itemId: string;
  name: string;
  notes: OfficeNote[];
  onOpenOffice?: (officeId: string) => void;
}> = ({ itemId, name, notes, onOpenOffice }) => {
  const pop = useNotePopover();
  const label = notes.length === 1 ? '1 office note' : `${notes.length} office notes`;
  return (
    <span
      ref={pop.wrapRef}
      className="no-print relative inline-block align-middle ml-1.5"
      onMouseEnter={pop.enter}
      onMouseLeave={pop.leave}
    >
      <button
        type="button"
        onClick={pop.togglePin}
        aria-expanded={pop.show}
        aria-label={`Show the office notes on ${name}`}
        className={`inline-flex items-center gap-1 px-1.5 py-px rounded-md border font-sans text-[9pt] font-bold not-italic leading-tight cursor-pointer ${
          pop.show
            ? 'bg-sky-200 border-sky-500 text-sky-950'
            : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
        }`}
      >
        <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </button>
      {pop.show && (
        <span
          role="note"
          data-office-notes={itemId}
          className="absolute left-0 top-full mt-1 z-30 block w-[24rem] max-w-[70vw] p-3 rounded-lg border border-sky-400 bg-sky-50 text-sky-950 shadow-lg font-sans text-[10.5pt] font-normal not-italic leading-snug text-left"
        >
          <span className="block text-[9.5pt] font-bold uppercase tracking-wide text-sky-800 mb-1.5">
            Notes in the offices' own reports
          </span>
          {notes.map((n) => (
            <span key={n.officeId} className="block py-1.5 border-t border-sky-200 first-of-type:border-t-0">
              <span className="flex items-center justify-between gap-2">
                <span className="font-bold">{n.officeName}</span>
                {onOpenOffice && (
                  <button
                    type="button"
                    onClick={() => {
                      pop.close();
                      onOpenOffice(n.officeId);
                    }}
                    className="shrink-0 px-2 py-0.5 rounded-md text-[9.5pt] font-bold text-sky-900 hover:bg-sky-100 cursor-pointer"
                  >
                    Open report
                  </button>
                )}
              </span>
              <span className="block whitespace-pre-wrap break-words">{n.text}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
};

const SavedNote: React.FC<{ itemId: string; name: string; text: string; onEdit: () => void }> = ({
  itemId,
  name,
  text,
  onEdit,
}) => {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const show = pinned || hover;

  // A pinned box closes with a click elsewhere or Escape
  useEffect(() => {
    if (!pinned) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setPinned(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinned(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [pinned]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const enter = () => {
    window.clearTimeout(closeTimer.current);
    setHover(true);
  };
  // A short pause lets the pointer travel from the tag into the box
  const leave = () => {
    closeTimer.current = window.setTimeout(() => setHover(false), 200);
  };

  return (
    <span ref={wrapRef} className="no-print relative inline-block align-middle ml-1.5" onMouseEnter={enter} onMouseLeave={leave}>
      <button
        type="button"
        onClick={() => setPinned((p) => !p)}
        aria-expanded={show}
        aria-label={`Show the note on ${name}`}
        className={`inline-flex items-center gap-1 px-1.5 py-px rounded-md border font-sans text-[9pt] font-bold not-italic leading-tight cursor-pointer ${
          show
            ? 'bg-amber-200 border-amber-500 text-amber-950'
            : 'bg-amber-100 border-amber-400 text-amber-900 hover:bg-amber-200'
        }`}
      >
        <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
        Note
      </button>
      {show && (
        <span
          role="note"
          data-line-note={itemId}
          className="absolute left-0 top-full mt-1 z-30 block w-[22rem] max-w-[70vw] p-3 rounded-lg border border-amber-400 bg-amber-50 text-amber-950 shadow-lg font-sans text-[10.5pt] font-normal not-italic leading-snug text-left whitespace-pre-wrap break-words"
        >
          {text}
          <span className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setPinned(false);
                setHover(false);
                onEdit();
              }}
              aria-label={`Edit the note on ${name}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10pt] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Edit note
            </button>
          </span>
        </span>
      )}
    </span>
  );
};

const LineNoteDialog: React.FC<{
  accountName: string;
  reportName: string;
  year: string;
  initial: string;
  hasNote: boolean;
  onSave: (text: string) => void;
  onClose: () => void;
}> = ({ accountName, reportName, year, initial, hasNote, onSave, onClose }) => {
  const [text, setText] = useState(initial);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = () => {
    onSave(text);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs anim-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="line-note-title"
        className="anim-pop w-full max-w-lg bg-th-surface rounded-2xl shadow-2xl border-2 border-th-border overflow-hidden"
      >
        <div className="p-6 flex items-start gap-4">
          <div className="p-3 rounded-xl shrink-0 bg-amber-50 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-2 border-amber-200 dark:border-amber-900">
            <StickyNote className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="line-note-title" className="text-lg font-bold text-th-text">
              {hasNote ? 'Edit note' : 'Add a note'}
            </h3>
            <p className="mt-1 text-sm text-th-muted">
              {reportName} · FY {year}
            </p>
            <p className="mt-3 text-base font-bold text-th-text break-words">{accountName}</p>
            <label htmlFor="line-note-text" className="sr-only">
              Note
            </label>
            <textarea
              id="line-note-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  save();
                }
              }}
              autoFocus
              rows={4}
              placeholder="For example: Confirmed with the accountant on Dec 20; amount includes the March adjustment."
              className="mt-2 w-full px-3.5 py-2.5 text-base bg-th-input border-2 border-th-border-strong focus:border-th-accent rounded-xl text-th-text focus:outline-hidden resize-y"
            />
            <p className="mt-1.5 text-sm text-th-muted">
              Shown on screen only, when you point at or click the Note tag. It is not printed and not put in Excel.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-th-muted hover:text-th-text p-1.5 rounded-lg cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-4 bg-th-subtle border-t border-th-border flex flex-wrap items-center justify-end gap-3">
          {hasNote && (
            <button
              type="button"
              onClick={() => {
                onSave('');
                onClose();
              }}
              className="mr-auto px-4 py-2.5 text-base font-bold text-red-700 dark:text-red-300 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              Delete note
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-base font-bold text-th-text bg-th-surface border-2 border-th-border-strong rounded-xl hover:bg-th-subtle-hover cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!text.trim() && !hasNote}
            className="px-5 py-2.5 text-base font-bold rounded-xl bg-th-accent hover:bg-th-accent-hover text-th-accent-fg shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save note
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
