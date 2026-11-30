import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Info,
  Lightbulb,
  LogOut,
  Mail,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ActiveTab } from './Navbar';
import { FinancialStatementType } from './FinancialStatementSidebar';
import { ConfirmModal } from './ConfirmModal';
import {
  FEEDBACK_RECIPIENT_EMAIL,
  getGmailAccessToken,
  googleSignInForGmail,
  initGmailAuth,
  sendFeedbackEmailViaGmail,
  signOutGmail,
} from '../utils/gmailFeedback';

export interface FeedbackEntry {
  id: string;
  createdAt: string;
  senderName: string;
  category: 'General Feedback' | 'Balance / Audit Issue' | 'Account Mapping' | 'Feature Request';
  officeContext: string;
  statementContext: string;
  subject: string;
  message: string;
  emailedTo?: string;
  emailedAt?: string;
}

const FEEDBACK_STORAGE_KEY = 'deped_ro6_feedback_log_v1';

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
  const [senderName, setSenderName] = useState('');
  const [category, setCategory] = useState<FeedbackEntry['category']>('General Feedback');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [includeActiveContext, setIncludeActiveContext] = useState(true);
  const [submitStatusMessage, setSubmitStatusMessage] = useState<string | null>(null);
  const [lastSubmittedEntry, setLastSubmittedEntry] = useState<FeedbackEntry | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [gmailUser, setGmailUser] = useState<User | null>(null);
  const [needsGmailAuth, setNeedsGmailAuth] = useState<boolean>(!getGmailAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [pendingSendEntry, setPendingSendEntry] = useState<{
    entry: FeedbackEntry;
    existingEntryId?: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const [feedbackLog, setFeedbackLog] = useState<FeedbackEntry[]>(() => {
    try {
      const saved = localStorage.getItem(FEEDBACK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore malformed storage
    }
    return [];
  });

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (user) => {
        setGmailUser(user);
        setNeedsGmailAuth(false);
      },
      () => {
        setGmailUser(null);
        setNeedsGmailAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(feedbackLog));
    } catch {
      // Ignore storage quota errors
    }
  }, [feedbackLog]);

  const buildEntryFromForm = (): FeedbackEntry => ({
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    senderName:
      senderName.trim() || gmailUser?.displayName || gmailUser?.email || 'User / Reviewer',
    category,
    officeContext: includeActiveContext
      ? `${currentOfficeName} (FY ${selectedYear})`
      : 'General / All Offices',
    statementContext: includeActiveContext ? STATEMENT_LABELS[selectedStatement] : 'Whole App',
    subject: subject.trim() || `${category} Note`,
    message: message.trim(),
  });

  const handleGoogleSignIn = async (): Promise<boolean> => {
    setAuthError(null);
    setIsLoggingIn(true);
    try {
      const result = await googleSignInForGmail();
      if (result) {
        setGmailUser(result.user);
        setNeedsGmailAuth(false);
        return true;
      }
      return false;
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in did not complete.'
      );
      return false;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthError(null);
    await signOutGmail();
    setGmailUser(null);
    setNeedsGmailAuth(true);
  };

  const buildMailtoHref = (item: FeedbackEntry): string => {
    const emailSubject = `[DepEd RO6 FS Feedback] [${item.category}] ${item.subject}`;
    const body = [
      `Category: ${item.category}`,
      `From: ${item.senderName}`,
      `Workspace: ${item.officeContext} · ${item.statementContext}`,
      '',
      item.message,
    ].join('\n');
    return `mailto:${FEEDBACK_RECIPIENT_EMAIL}?subject=${encodeURIComponent(
      emailSubject
    )}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setAuthError(null);

    const entry = buildEntryFromForm();
    if (!needsGmailAuth && getGmailAccessToken()) {
      setPendingSendEntry({ entry });
      return;
    }

    setFeedbackLog((prev) => [entry, ...prev]);
    setLastSubmittedEntry(entry);
    setSubject('');
    setMessage('');
    setSubmitStatusMessage(
      'Feedback saved! No sign-in required — use "Open in Email App" below or optional Gmail to email it.'
    );
  };

  const handleConfirmSendEmail = async () => {
    if (!pendingSendEntry) return;
    const { entry, existingEntryId } = pendingSendEntry;
    setPendingSendEntry(null);
    setAuthError(null);
    setIsSendingEmail(true);

    try {
      await sendFeedbackEmailViaGmail({
        senderName: entry.senderName,
        category: entry.category,
        officeContext: entry.officeContext,
        statementContext: entry.statementContext,
        subject: entry.subject,
        message: entry.message,
      });

      const sentAt = new Date().toISOString();
      if (existingEntryId) {
        setFeedbackLog((prev) =>
          prev.map((item) =>
            item.id === existingEntryId
              ? { ...item, emailedTo: FEEDBACK_RECIPIENT_EMAIL, emailedAt: sentAt }
              : item
          )
        );
      } else {
        setFeedbackLog((prev) => [
          { ...entry, emailedTo: FEEDBACK_RECIPIENT_EMAIL, emailedAt: sentAt },
          ...prev,
        ]);
        setSubject('');
        setMessage('');
      }

      setLastSubmittedEntry(null);
      setSubmitStatusMessage(`Feedback emailed to ${FEEDBACK_RECIPIENT_EMAIL}.`);
      window.setTimeout(() => setSubmitStatusMessage(null), 5000);
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Unable to send feedback email.';
      setAuthError(errMsg);
      if (!getGmailAccessToken()) {
        setNeedsGmailAuth(true);
      }
      if (!existingEntryId) {
        setFeedbackLog((prev) => [entry, ...prev]);
      }
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleRequestResendSaved = async (item: FeedbackEntry) => {
    setAuthError(null);
    if (needsGmailAuth || !getGmailAccessToken()) {
      const signedIn = await handleGoogleSignIn();
      if (!signedIn) return;
    }
    setPendingSendEntry({ entry: item, existingEntryId: item.id });
  };

  const formatEntryText = (item: FeedbackEntry) => {
    const dateStr = new Date(item.createdAt).toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    return [
      `[${item.category}] ${item.subject}`,
      `From: ${item.senderName} | Date: ${dateStr}`,
      `Context: ${item.officeContext} · ${item.statementContext}`,
      `Feedback: ${item.message}`,
    ].join('\n');
  };

  const handleCopySingle = async (item: FeedbackEntry) => {
    try {
      await navigator.clipboard.writeText(formatEntryText(item));
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === item.id ? null : curr)), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleCopyAll = async () => {
    if (feedbackLog.length === 0) return;
    const text = [
      'DepEd Region VI Financial Statement System — Feedback Log',
      '========================================================',
      '',
      feedbackLog.map(formatEntryText).join('\n\n--------------------------------------------------------\n\n'),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadLog = () => {
    if (feedbackLog.length === 0) return;
    const text = [
      'DepEd Region VI Financial Statement System — Feedback Log',
      `Exported: ${new Date().toLocaleString('en-PH')}`,
      '========================================================================',
      '',
      feedbackLog.map(formatEntryText).join('\n\n------------------------------------------------------------------------\n\n'),
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DepEd-RO6-FS-Feedback-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDeleteEntry = (id: string) => {
    setFeedbackLog((prev) => prev.filter((item) => item.id !== id));
  };

  const workflowSteps = [
    {
      step: '1',
      title: 'Pick an Office, Year, and Report',
      desc: 'At the top of the page, pick the office and the fiscal year (2024 to 2026; choose + Add FY to add the next year). Right below it, choose one of the 5 reports: Balance Sheet, Income & Expenses, Cash Flows, Net Assets / Equity, or Budget vs. Actual.',
    },
    {
      step: '2',
      title: 'Type Numbers or Upload an Excel File',
      desc: 'Go to Encode & Upload Data in the left menu. You can type numbers in by hand, or click Upload Excel to bring in data from a spreadsheet. Check the preview on screen; if an amount or account is wrong, open Edit accounts & amounts and fix it before saving.',
    },
    {
      step: '3',
      title: 'Check If Everything Balances',
      desc: 'Look at the checks button at the top right (for example "All 12 checks passed"). The app checks that the reports agree with each other for the year and the year before, for example that Assets equal Liabilities plus Equity and that ending cash is the same on the Balance Sheet and Cash Flows. Click it to see any check that needs attention.',
    },
    {
      step: '4',
      title: 'View One Office, All Offices Combined, or Side by Side',
      desc: 'Use Single Office Report to read one office at a time (Detailed or Condensed). Use Region VI Consolidated to add every office together into one regional report, or Compare Offices Table to compare all offices side by side.',
    },
    {
      step: '5',
      title: 'Download Excel Files, Print, or Open Settings',
      desc: 'Click Export Excel to save spreadsheets or Print for A4 paper copies. Headings are made for you from the office and year (for example "Department of Education Regional Office No. VI"). Open Settings at the top right to look up saved numbers in the Data Bank, edit the list of offices or accounts, or clear old data.',
    },
  ];

  const tipsAndTricks = [
    {
      title: 'Click a Row Number to Set the Starting Row',
      detail:
        'After uploading a spreadsheet, click Change Columns, then click any row number on the left edge (1, 2, 3...) to set the Starting Excel Row. Set the columns first, then fix amounts, because Change Columns reads the sheet again.',
    },
    {
      title: 'Jump Straight to Any Problem Row in Excel',
      detail:
        'If the upload preview shows a warning that a total does not match, click Review Line Items or the warning badge. The page scrolls to that line and opens your Excel sheet on that exact row.',
    },
    {
      title: 'Switch "Miscellaneous Income" for One Year Only',
      detail:
        'Different offices sometimes put Miscellaneous Income in different sections. In the upload preview, use the quick switch right on that row to move it between Revenue and Non-Operating Income for one year without re-uploading the file.',
    },
    {
      title: 'Automatic Office Detection (Even With Typos)',
      detail:
        'When you upload an Excel file, the app reads the sheet title to suggest the right office, even telling Iloilo apart from Iloilo City and handling small typos like "Iloil" or "Iloilo Cty". You can always choose the office yourself. The statement heading is then made from the office and year you chose, so a wrong heading in the file does not matter.',
    },
    {
      title: 'Sub-Accounts Without Double-Counting',
      detail:
        'If a file lists a group total (such as Other Bonuses and Allowances) and the items under it (such as CNA, PEI and PBB), the app saves the items to their own accounts and never counts the total twice. On the Detailed Income & Expenses statement, click ▾ next to the parent account to show them as one line, and ▸ to show them again.',
    },
    {
      title: 'Last-Year Guard & Automatic Jan 1 Cash',
      detail:
        'When uploading a two-year Excel file, saved numbers from last year are checked before overwriting. Ending cash on December 31 also carries forward automatically to January 1 of the next year (and you can edit FY 2024 January 1 cash anytime).',
    },
    {
      title: 'Type Note Numbers Directly & Resize Live Preview',
      detail:
        'Click a light-blue Note box (✎) on the condensed Balance Sheet, condensed Income & Expenses or Budget vs. Actual and type, for example 6a. The boxes do not show when printed. When Live Preview is open during data entry, drag its bottom or corner edge to make it bigger or smaller.',
    },
    {
      title: 'Install It Like a Regular Program',
      detail:
        'Open How to Install in the left menu for picture steps to download the Windows or Mac installer. If your computer blocks installers, click Install Desktop App at the bottom of the left menu to add the app from Chrome or Edge instead. Either way it opens in its own window with the DepEd icon and works offline.',
    },
  ];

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
                About &amp; User Guide
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-th-text leading-tight mt-0.5">
                DepEd Region VI Financial Statement System
              </h1>
              <p className="mt-1.5 text-sm sm:text-base text-th-muted max-w-3xl leading-relaxed">
                A simple workspace that stores, checks, and combines financial reports from Regional Office VI and all Schools Division Offices.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('entry')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold bg-th-primary text-th-primary-fg hover:opacity-95 transition-opacity cursor-pointer"
            >
              Go to Data Entry
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('consolidated')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold bg-th-subtle text-th-text border border-th-border hover:bg-th-subtle-hover transition-colors cursor-pointer"
            >
              Open Consolidated FS
            </button>
          </div>
        </div>
      </header>

      {/* Section 1: Why This Project Was Made */}
      <section className="civic-card p-6 sm:p-7 transition-colors space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-th-border">
          <Building2 className="w-5 h-5 text-th-accent-text shrink-0" />
          <h2 className="font-display text-xl font-bold text-th-text">
            1. Why This Project Was Made
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm sm:text-base text-th-text leading-relaxed">
          <div className="p-4 sm:p-5 rounded-xl bg-th-subtle/40 border border-th-border space-y-1.5">
            <h3 className="text-sm sm:text-base font-bold text-th-text">
              Before This App
            </h3>
            <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
              Every year, DepEd Regional Office VI and its Schools Division Offices have to combine all their financial statements into one regional report. Doing this meant opening many separate Excel files and copying numbers by hand, which took a long time and made it easy to miss a line or lose track of updates.
            </p>
          </div>
          <div className="p-4 sm:p-5 rounded-xl bg-th-subtle/40 border border-th-border space-y-1.5">
            <h3 className="text-sm sm:text-base font-bold text-th-text">
              How This Tool Helps
            </h3>
            <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
              This project was made for <strong>easier combining of regional reports</strong> and a <strong>clean, organized database</strong> of all five financial statements across years. Everything stays in one place so reports can be checked, combined, exported to Excel, and reviewed much faster for annual reporting.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: How the Whole App Works */}
      <section className="civic-card p-6 sm:p-7 transition-colors space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-th-border">
          <BookOpen className="w-5 h-5 text-th-accent-text shrink-0" />
          <div>
            <h2 className="font-display text-xl font-bold text-th-text">
              2. How the Whole App Works
            </h2>
            <p className="text-xs sm:text-sm text-th-muted">
              Follow these 5 simple steps from putting in numbers to downloading finished reports.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {workflowSteps.map((item, index) => (
            <div
              key={item.step}
              className={`p-4 sm:p-5 rounded-xl bg-th-subtle/45 border border-th-border flex items-start gap-3.5 ${
                index === workflowSteps.length - 1 ? 'md:col-span-2' : ''
              }`}
            >
              <span className="w-8 h-8 rounded-lg bg-th-primary text-th-primary-fg text-sm font-bold flex items-center justify-center shrink-0">
                {item.step}
              </span>
              <div className="space-y-1 min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-th-text leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Helpful Reference Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-th-subtle/30 border border-th-border space-y-1.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-th-text">
              <FileSpreadsheet className="w-4 h-4 text-th-accent-text shrink-0" />
              <span>How Exported Excel Files Are Named</span>
            </div>
            <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
              Combined Region VI files are saved as{' '}
              <code className="font-mono text-th-text">SFPosition-condensed</code>,{' '}
              <code className="font-mono text-th-text">SFPosition-detailed</code>,{' '}
              <code className="font-mono text-th-text">SFPerformance-condensed</code>,{' '}
              <code className="font-mono text-th-text">SFPerformance-detailed</code>,{' '}
              <code className="font-mono text-th-text">SCF-condensed</code>,{' '}
              <code className="font-mono text-th-text">SCF-detailed</code>,{' '}
              <code className="font-mono text-th-text">SCNAE</code>, and{' '}
              <code className="font-mono text-th-text">SCBAA</code>. Single-office files add that office&apos;s short code in front (<code className="font-mono text-th-text">RO</code>, <code className="font-mono text-th-text">ILO</code>, <code className="font-mono text-th-text">ILOCT</code>, <code className="font-mono text-th-text">PAS</code>, <code className="font-mono text-th-text">AKL</code>, <code className="font-mono text-th-text">ATQ</code>, <code className="font-mono text-th-text">CPZ</code>, <code className="font-mono text-th-text">RXS</code>, <code className="font-mono text-th-text">GUIM</code>), such as <code className="font-mono text-th-text">RO-SFPosition-detailed.xlsx</code>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-th-subtle/30 border border-th-border space-y-1.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-th-text">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>Where Your Data Is Saved</span>
            </div>
            <p className="text-xs sm:text-sm text-th-muted leading-relaxed">
              Every number, custom account, Note number, and office name you add is saved automatically in your browser. Your work stays ready even when you close the page or work offline. Open <strong>Settings → Data Bank</strong> anytime to search or edit saved amounts.
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: Tips & Tricks (Non-Redundant) */}
      <section className="civic-card p-6 sm:p-7 transition-colors space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-th-border">
          <Lightbulb className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
          <div>
            <h2 className="font-display text-xl font-bold text-th-text">
              3. Tips &amp; Tricks
            </h2>
            <p className="text-xs sm:text-sm text-th-muted">
              Handy shortcuts built into the app to save you extra time.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tipsAndTricks.map((tip, idx) => (
            <div
              key={tip.title}
              className="p-4 rounded-xl bg-th-subtle/40 border border-th-border flex items-start gap-3"
            >
              <div className="w-6 h-6 rounded-md bg-th-accent/15 text-th-accent-text text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-bold text-th-text flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-th-accent-text shrink-0" />
                  <span>{tip.title}</span>
                </h3>
                <p className="text-xs sm:text-sm text-th-muted leading-relaxed">{tip.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Feedback */}
      <section className="civic-card p-6 sm:p-7 transition-colors space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-th-border">
          <div className="flex items-center gap-2.5">
            <MessageSquarePlus className="w-5 h-5 text-th-accent-text shrink-0" />
            <div>
              <h2 className="font-display text-xl font-bold text-th-text">
                4. Feedback &amp; Notes
              </h2>
              <p className="text-xs sm:text-sm text-th-muted">
                No sign-in needed to save feedback. You can send notes via your device&apos;s email app to{' '}
                <strong className="text-th-text">{FEEDBACK_RECIPIENT_EMAIL}</strong>, or optionally sign in with Google to send straight from this page.
              </p>
            </div>
          </div>

          {feedbackLog.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAll}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold bg-th-subtle text-th-text border border-th-border hover:bg-th-subtle-hover inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedAll ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <ClipboardCopy className="w-3.5 h-3.5" />
                )}
                <span>{copiedAll ? 'Copied All' : 'Copy All Notes'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadLog}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold bg-th-primary text-th-primary-fg hover:opacity-95 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .TXT</span>
              </button>
            </div>
          )}
        </div>

        {authError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs sm:text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Submission Form */}
          <form onSubmit={handleSubmitFeedback} className="lg:col-span-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-th-text mb-1">
                  Your Name or Office (Optional)
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="e.g., Audit Team / SDO Iloilo"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm text-th-text placeholder:text-th-muted focus:outline-hidden focus:ring-2 focus:ring-th-accent/40"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-th-text mb-1">
                  What is this about?
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FeedbackEntry['category'])}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm font-medium text-th-text focus:outline-hidden focus:ring-2 focus:ring-th-accent/40 cursor-pointer"
                >
                  <option value="General Feedback">General Feedback</option>
                  <option value="Balance / Audit Issue">Balance / Audit Issue</option>
                  <option value="Account Mapping">Account Mapping</option>
                  <option value="Feature Request">Feature Request</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-th-text mb-1">
                Short Title
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Excel row mismatch or idea for new feature"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-th-input border border-th-border-strong text-sm text-th-text placeholder:text-th-muted focus:outline-hidden focus:ring-2 focus:ring-th-accent/40"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-th-text mb-1">
                Your Message <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us what worked well, what was confusing, or what you would like improved..."
                className="w-full px-3 py-2 rounded-lg bg-th-input border border-th-border-strong text-sm text-th-text placeholder:text-th-muted focus:outline-hidden focus:ring-2 focus:ring-th-accent/40 resize-y"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-th-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeActiveContext}
                onChange={(e) => setIncludeActiveContext(e.target.checked)}
                className="rounded border-th-border-strong cursor-pointer"
              />
              <span>
                Include current screen (<strong className="text-th-text">{currentOfficeName}</strong> · FY {selectedYear} · {STATEMENT_LABELS[selectedStatement]})
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={!message.trim() || isSendingEmail}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-th-accent text-th-accent-fg hover:bg-th-accent-hover disabled:opacity-45 disabled:cursor-not-allowed text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSendingEmail
                    ? 'Sending...'
                    : !needsGmailAuth && gmailUser
                    ? 'Send Feedback to Email'
                    : 'Save Feedback'}
                </span>
              </button>

              {message.trim() && (
                <a
                  href={buildMailtoHref(buildEntryFromForm())}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-th-subtle text-th-text border border-th-border-strong hover:bg-th-subtle-hover text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Email App</span>
                </a>
              )}
            </div>

            {submitStatusMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 space-y-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{submitStatusMessage}</span>
                </div>
                {lastSubmittedEntry && (
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildMailtoHref(lastSubmittedEntry)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 hover:bg-emerald-800 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in Email App</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRequestResendSaved(lastSubmittedEntry)}
                      className="px-2.5 py-1 rounded-lg bg-th-surface text-th-text border border-th-border-strong font-bold inline-flex items-center gap-1.5 hover:bg-th-subtle-hover transition-colors cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Optional: Send via Gmail</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Optional Gmail Connection Footer */}
            <div className="pt-2 border-t border-th-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-th-muted min-w-0">
                <Mail className="w-3.5 h-3.5 text-th-accent-text shrink-0" />
                {!needsGmailAuth && gmailUser ? (
                  <span className="truncate">
                    Optional Gmail connected: <strong className="text-th-text">{gmailUser.email || gmailUser.displayName}</strong>
                  </span>
                ) : (
                  <span>Optional: Connect Google to send directly without leaving this tab.</span>
                )}
              </div>

              {!needsGmailAuth && gmailUser ? (
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-th-surface text-th-text border border-th-border-strong hover:bg-th-subtle-hover inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isLoggingIn}
                  className="h-9 px-3 rounded-md bg-white hover:bg-slate-50 active:bg-slate-100 text-[#1f1f1f] border border-[#747775] text-xs font-medium inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                  <span>{isLoggingIn ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              )}
            </div>
          </form>

          {/* Saved Feedback Log */}
          <div className="lg:col-span-6 space-y-3">
            <h3 className="text-sm font-bold text-th-text">
              Saved Feedback Notes ({feedbackLog.length})
            </h3>

            {feedbackLog.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-th-border bg-th-subtle/25 text-center space-y-1.5">
                <p className="text-sm font-semibold text-th-text">No notes saved yet</p>
                <p className="text-xs text-th-muted">
                  Sent emails and saved feedback notes appear here so you can review, copy, or download them anytime.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {feedbackLog.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-th-subtle/45 border border-th-border space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-th-primary text-th-primary-fg">
                            {item.category}
                          </span>
                          {item.emailedTo && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800">
                              Emailed
                            </span>
                          )}
                          <span className="text-sm font-bold text-th-text truncate">
                            {item.subject}
                          </span>
                        </div>
                        <div className="text-[11px] text-th-muted mt-1">
                          {item.senderName} · {item.officeContext} ·{' '}
                          {new Date(item.createdAt).toLocaleDateString('en-PH', {
                            month: 'short',
                            day: '2-digit',
                            year: 'numeric',
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={buildMailtoHref(item)}
                          title={`Open in email app to ${FEEDBACK_RECIPIENT_EMAIL}`}
                          className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle-hover transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        {!item.emailedTo && (
                          <button
                            type="button"
                            onClick={() => handleRequestResendSaved(item)}
                            title={`Send via Gmail to ${FEEDBACK_RECIPIENT_EMAIL}`}
                            className="p-1.5 rounded-lg text-th-accent-text hover:bg-th-subtle-hover transition-colors cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopySingle(item)}
                          title="Copy feedback note"
                          className="p-1.5 rounded-lg text-th-muted hover:text-th-text hover:bg-th-subtle-hover transition-colors cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <ClipboardCopy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(item.id)}
                          title="Delete feedback note"
                          className="p-1.5 rounded-lg text-th-muted hover:text-red-600 dark:hover:text-red-400 hover:bg-th-subtle-hover transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-th-text whitespace-pre-wrap leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <ConfirmModal
        isOpen={pendingSendEntry !== null}
        title="Send Feedback Email?"
        message={
          pendingSendEntry
            ? `Send "${pendingSendEntry.entry.subject}" directly to ${FEEDBACK_RECIPIENT_EMAIL} using your connected Gmail account${
                gmailUser?.email ? ` (${gmailUser.email})` : ''
              }?`
            : ''
        }
        confirmLabel="Yes, Send Email"
        cancelLabel="Cancel"
        variant="primary"
        onConfirm={handleConfirmSendEmail}
        onCancel={() => setPendingSendEntry(null)}
      />
    </div>
  );
};
