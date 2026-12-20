import React, { useState } from 'react';
import { IS_FUNDS_APP, W, tw } from '../appVariant';
import { APP_VERSION } from '../hooks/useUpdateCheck';

import { Check, ChevronDown, ClipboardCopy, Download, Info, Mail, MessageSquarePlus } from 'lucide-react';
import { HowToInstallView } from './HowToInstallView';
import { ActiveTab } from './Navbar';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { UserGuide } from './UserGuide';

/** Where feedback emails go. */
export const FEEDBACK_RECIPIENT_EMAIL = 'alim.michaeljasonp@gmail.com';

const CATEGORIES = ['General feedback', 'Balance / check problem', 'Account matching', 'Idea for a new feature'] as const;

const STATEMENT_LABELS: Record<FinancialStatementType, string> = {
  position: 'Balance Sheet (Financial Position)',
  performance: 'Income & Expenses (Financial Performance)',
  cash_flows: 'Cash Flows',
  net_assets: 'Net Assets / Equity',
  budget_comparison: 'Budget vs. Actual (SCBAA)',
};

interface AboutViewProps {
  currentOfficeName: string;
  selectedYear: string;
  selectedStatement: FinancialStatementType;
  onNavigateTab: (tab: ActiveTab) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  currentOfficeName,
  selectedYear,
  selectedStatement,
  onNavigateTab,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>(CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [copied, setCopied] = useState(false);

  const emailSubject = `[DepEd RO6 FS] ${category}${subject.trim() ? `: ${subject.trim()}` : ''}`;
  const emailBody = [
    name.trim() ? `From: ${name.trim()}` : null,
    includeContext ? `Where: ${currentOfficeName}, FY ${selectedYear}, ${STATEMENT_LABELS[selectedStatement]}` : null,
    '',
    message.trim(),
  ]
    .filter((l) => l !== null)
    .join('\n');
  const mailto = `mailto:${FEEDBACK_RECIPIENT_EMAIL}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${FEEDBACK_RECIPIENT_EMAIL}\nSubject: ${emailSubject}\n\n${emailBody}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const field = 'w-full min-h-[42px] px-3 py-2 rounded-lg bg-th-input border border-th-border-strong text-base text-th-text';

  return (
    <div className="w-full space-y-6 pb-10">
      {/* Standalone Page Header */}
      <header className="civic-card p-6 sm:p-7 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="p-3 bg-th-primary text-th-primary-fg rounded-xl shrink-0 shadow-xs">
              <Info className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-th-accent-text">
                {IS_FUNDS_APP ? <>About &amp; User Guide</> : <>Help &amp; User Guide</>}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-th-text leading-tight mt-0.5">
                {W.appName}
              </h1>
              <p className="mt-1.5 text-sm sm:text-base text-th-muted max-w-3xl leading-relaxed">
                {tw('Store, check, combine and print the financial statements of Regional Office VI and all Schools Division Offices. Follow the picture steps below.')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('entry')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold bg-th-primary text-th-primary-fg hover:opacity-95 transition-opacity cursor-pointer"
            >
              Go to Encode &amp; Upload Data
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('deped-ro6:start-tour'))}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold bg-th-subtle text-th-text border border-th-border hover:bg-th-subtle-hover transition-colors cursor-pointer"
            >
              Show the welcome tour
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('consolidated')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold bg-th-subtle text-th-text border border-th-border hover:bg-th-subtle-hover transition-colors cursor-pointer"
            >
              Open {W.consolidated}
            </button>
          </div>
        </div>
      </header>

      <UserGuide onNavigateTab={onNavigateTab} />

      {!IS_FUNDS_APP && (
        <details id="how-to-install" className="civic-card group">
          <summary className="list-none cursor-pointer p-6 sm:p-7 flex items-center gap-3">
            <Download className="w-5 h-5 text-th-accent-text shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-bold text-th-text">How to install on another computer</span>
              <span className="block text-sm text-th-muted">Picture steps for putting the app on a Windows computer</span>
            </span>
            <ChevronDown className="w-5 h-5 text-th-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-6 sm:px-7 pb-7">
            <HowToInstallView />
          </div>
        </details>
      )}

      {/* Feedback: opens the computer's email app, no sign-in */}
      <section className="civic-card p-6 sm:p-7 space-y-4">
        <div className="flex items-start gap-2.5 pb-3 border-b border-th-border">
          <MessageSquarePlus className="w-5 h-5 text-th-accent-text shrink-0 mt-1" />
          <div>
            <h2 className="font-display text-xl font-bold text-th-text">Send feedback</h2>
            <p className="text-sm text-th-muted">
              Found a problem or have an idea? Write it here and click <strong className="text-th-text">Email feedback</strong>.
              Your email app opens with the message ready to send to{' '}
              <strong className="text-th-text">{FEEDBACK_RECIPIENT_EMAIL}</strong>.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-sm font-bold text-th-text">Your name (optional)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-bold text-th-text">About</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])} className={field}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-sm font-bold text-th-text">Subject (optional)</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className={field} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-bold text-th-text">Message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            placeholder="What happened, or what would you like the app to do?"
            className={`${field} min-h-[120px]`}
          />
        </label>
        <label className="flex items-center gap-2.5 text-sm text-th-text cursor-pointer">
          <input type="checkbox" checked={includeContext} onChange={(e) => setIncludeContext(e.target.checked)} className="w-4 h-4" />
          Include where I am in the app ({currentOfficeName}, FY {selectedYear}, {STATEMENT_LABELS[selectedStatement]})
        </label>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={message.trim() ? mailto : undefined}
            aria-disabled={!message.trim()}
            onClick={(e) => {
              if (!message.trim()) e.preventDefault();
            }}
            className={`inline-flex items-center gap-2 min-h-[44px] px-5 rounded-lg text-base font-bold bg-th-accent text-th-accent-fg hover:bg-th-accent-hover ${
              message.trim() ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
            }`}
          >
            <Mail className="w-4 h-4" />
            Email feedback
          </a>
          <button
            type="button"
            disabled={!message.trim()}
            onClick={copyText}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text hover:bg-th-subtle-hover disabled:opacity-50 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <ClipboardCopy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy text instead'}
          </button>
          <span className="text-sm text-th-muted">No email app? Copy the text and paste it into Gmail or Outlook.</span>
        </div>
      </section>

      <p className="px-1 pb-2 text-xs text-th-muted/80 leading-relaxed max-w-3xl">
        Developed in 2026 by Michael Jason P. Alim, State Auditing Examiner, for NGAS B – Cluster 5, primarily
        Team 1. Built to make consolidating the financial statements of{' '}
        {IS_FUNDS_APP ? 'the funds of DepEd Regional Office VI' : 'DepEd Region VI'} faster, more accurate and
        easier to review, so that less time goes to retyping and re-adding figures and more goes to the audit
        itself.
        {!IS_FUNDS_APP && APP_VERSION && <> Version {APP_VERSION}.</>}
      </p>
    </div>
  );
};
