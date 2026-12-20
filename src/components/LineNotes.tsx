import React, { createContext, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MessageSquarePlus, StickyNote, X } from 'lucide-react';
import { IS_FUNDS_APP } from '../appVariant';
import { LineNote, saveLineNote, useLineNotes } from '../utils/lineNotes';

/**
 * Notes on an account of a report (screen only). The report wraps its statement in
 * <LineNoteProvider>; each account name is followed by <LineNoteMark>. Pointing at an
 * account shows a small note button; a saved note shows in amber under the account.
 * Region VI app only for now.
 */
interface Ctx {
  notes: Record<string, LineNote>;
  open: (itemId: string, name: string) => void;
}
const LineNoteContext = createContext<Ctx | null>(null);

interface ProviderProps {
  year: string;
  /** An office id, or CONSOLIDATED_SCOPE for the consolidated report. */
  scope: string;
  /** Shown in the note window, for example "Iloilo City Division". */
  reportName: string;
  children: React.ReactNode;
}

export const LineNoteProvider: React.FC<ProviderProps> = (props) =>
  IS_FUNDS_APP ? <>{props.children}</> : <RegionLineNoteProvider {...props} />;

const RegionLineNoteProvider: React.FC<ProviderProps> = ({ year, scope, reportName, children }) => {
  const notes = useLineNotes(year, scope);
  const [editing, setEditing] = useState<{ itemId: string; name: string } | null>(null);
  return (
    <LineNoteContext.Provider value={{ notes, open: (itemId, name) => setEditing({ itemId, name }) }}>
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
  return (
    <>
      <button
        type="button"
        onClick={() => ctx.open(itemId, name)}
        title="Edit this note (not printed)"
        aria-label={`Edit the note on ${name}`}
        className="no-print ml-1.5 inline-flex align-middle p-0.5 rounded text-amber-700 hover:bg-amber-100 cursor-pointer"
      >
        <StickyNote className="w-4 h-4" />
      </button>
      <div
        className="no-print mt-0.5 mb-1 px-2 py-1 rounded-md border border-amber-300 bg-amber-50 text-amber-950 text-[10pt] leading-snug whitespace-pre-wrap break-words font-sans font-normal not-italic text-left"
        data-line-note={itemId}
      >
        <span className="font-bold">Note: </span>
        {note.text}
      </div>
    </>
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
              Shown on screen under this account only. It is not printed and not put in Excel.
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
