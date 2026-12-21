import React from 'react';
import { IS_FUNDS_APP, tw } from '../appVariant';
import { BookOpen, Check, Lightbulb } from 'lucide-react';
import { ActiveTab } from './Navbar';

/**
 * Picture-by-picture user guide, styled like the How to Install page.
 * Pictures are real screenshots of the app (public/user-guide/), with the thing to click
 * circled in red. To refresh them after a big screen change, retake the screenshots at the
 * same size and keep the file names.
 */

// Pictures retaken for the Fund Statements app live in public/user-guide/funds/; the rest are shared.
const FUNDS_PICTURES = new Set(['01-left-menu', '02-office-year-report', '06-detailed-condensed', '08-export-print', '09-correct-amount', '10-year-to-year']);
const pic = (name: string) =>
  IS_FUNDS_APP && FUNDS_PICTURES.has(name) ? `/user-guide/funds/${name}.webp` : `/user-guide/${name}.webp`;

const Strong: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <strong className="font-bold text-th-text">{children}</strong>
);

interface GuideStep {
  title: string;
  image: string;
  alt: string;
  body: React.ReactNode;
  tip?: React.ReactNode;
  go?: { tab: ActiveTab; label: string };
}

const STEPS: GuideStep[] = [
  {
    title: 'Pick the office, the year and the report',
    image: pic('02-office-year-report'),
    alt: 'The Office and Fiscal year pickers at the top of the page, and the row of five reports below them, circled in red',
    body: (
      <p>
        At the top of every page, choose the <Strong>{tw('Office')}</Strong> and the <Strong>Fiscal year</Strong>. The
        arrows next to them move to the next or previous one. Then click one of the five reports:{' '}
        <Strong>Balance Sheet</Strong>, <Strong>Income &amp; Expenses</Strong>, <Strong>Cash Flows</Strong>,{' '}
        <Strong>Net Assets / Equity</Strong> or <Strong>Budget vs. Actual</Strong>.
      </p>
    ),
    tip: (
      <>
        Need a new year? Open the Fiscal year picker and choose <Strong>+ Add FY</Strong> at the bottom of the
        list.
      </>
    ),
  },
  {
    title: 'Type the amounts, or upload an Excel file',
    image: pic('03-upload-excel'),
    alt: 'The Quick Add and Batch Entry box, with the green Upload Excel button circled in red',
    body: (
      <p>
        Open <Strong>Encode &amp; Upload Data</Strong> in the left menu. Click <Strong>Upload Excel</Strong> and
        choose your file. To type amounts by hand instead, pick an account, type the amount and click{' '}
        <Strong>Add to Batch</Strong>.
      </p>
    ),
    tip: (
      <>
        Click <Strong>Live Preview</Strong> to see the statement change while you type.
      </>
    ),
    go: { tab: 'entry', label: 'Go to Encode & Upload Data' },
  },
  {
    title: 'Check the upload, fix any mistake, then save',
    image: pic('04-review-upload'),
    alt: 'The Review Uploaded Excel File window, with "Edit accounts & amounts" and the blue Save button circled in red',
    body: (
      <>
        <p>
          A review window opens. The box <Strong>things to check</Strong> lists anything that needs a look, each with
          one button to fix it. Look at the statement. If an amount is wrong, click it on the statement and type the right one
          {IS_FUNDS_APP ? (
            <> (or click <Strong>Edit accounts &amp; amounts</Strong>)</>
          ) : (
            <>. Only if something can&apos;t be fixed there, click <Strong>Show the rows of my file</Strong></>
          )}
          . Changed amounts turn
          yellow, and <Strong>Undo</Strong> puts back the Excel value.
        </p>
        <p className="mt-2">
          When it looks right, click the blue <Strong>Save</Strong> button at the bottom right.
        </p>
      </>
    ),
    tip: (
      <>
        A total does not match your Excel file? Click <Strong>Show in Excel</Strong>: your sheet opens beside the
        window with the row highlighted. Click <Strong>Hide</Strong> to fold it away. Also check that the {tw('office')} at the
        top right is the right one.
      </>
    ),
  },
  {
    title: 'Look at the checks',
    image: pic('05-checks'),
    alt: 'The checks button at the top right of the page, circled in red',
    body: (
      <p>
        The button at the top right tells you if the reports agree with each other, for example that Assets equal
        Liabilities plus Equity. <Strong>Green</Strong> means all checks passed. <Strong>Orange</Strong> means
        some need attention: click it to see which ones.
      </p>
    ),
  },
  {
    title: 'View the report: Detailed or Condensed, and the Display menu',
    image: pic('06-detailed-condensed'),
    alt: 'The Detailed and Condensed switch and the Display button, circled in red',
    body: (
      <p>
        Open <Strong>{tw('Single Office Report')}</Strong> {tw('for one office, or')} <Strong>{tw('Region VI Consolidated')}</Strong> for{' '}
        {tw('all offices added together.')} Click <Strong>Detailed</Strong> to see every account, or{' '}
        <Strong>Condensed</Strong> for the short version. <Strong>Display</Strong> changes only what you see on
        the screen: show accounts with no amount, show the UACS codes, add <Strong>Row guides</Strong> (light lines
        or dotted lines to follow a row across), and make the statement text bigger or smaller.
      </p>
    ),
    tip: (
      <>
        On wide screens the year headings stay at the top while you scroll. Point at an account to light it up
        with its depreciation and Net Value. None of this is printed.
        <br />
        Some accounts have smaller accounts under them (for example CNA, PEI and PBB). On the Detailed Income &amp;
        Expenses report, click <Strong>▾</Strong> to show them as one line and <Strong>▸</Strong> to show them
        again.
      </>
    ),
    go: { tab: 'divisional', label: 'Go to Single Office Report' },
  },
  {
    title: 'Type the note numbers',
    image: pic('07-note-boxes'),
    alt: 'The Note column of the condensed Balance Sheet, with an empty light-blue note box circled in red',
    body: (
      <p>
        On the condensed Balance Sheet and the condensed Income &amp; Expenses, click a{' '}
        <Strong>light-blue box (✎)</Strong> in the Note column and type, for example <Strong>6</Strong> or{' '}
        <Strong>7a</Strong>. It saves by itself.
      </p>
    ),
    tip: (
      <>The same note shows on every {tw('office')}&apos;s report. The blue boxes do not show when printed.</>
    ),
  },
  {
    title: 'Save to Excel or print',
    image: pic('08-export-print'),
    alt: 'The green Export Excel button and the open Print menu, circled in red',
    body: (
      <>
        <p>
          Click <Strong>Export Excel</Strong> to save the report as an Excel file. Click <Strong>Print</Strong> and
          choose:
        </p>
        <ul className="mt-1.5 list-disc pl-5 space-y-1">
          <li>
            <Strong>Print official copy</Strong>: the statement on A4 paper, ready to submit.
          </li>
          <li>
            <Strong>Print for reading</Strong>: bigger text for checking on paper, marked &quot;Review copy – not for
            submission&quot;.
          </li>
          <li>
            <Strong>Print all statements</Strong>: all five statements, with the condensed versions, as one document
            (or one PDF).
          </li>
        </ul>
      </>
    ),
    tip: (
      <>
        Excel files are named by {tw('office')} and report, for example <Strong>RO-SFPosition-detailed.xlsx</Strong>.
      </>
    ),
  },
  {
    title: 'Fix a wrong amount on the report',
    image: pic('09-correct-amount'),
    alt: 'The Correct an amount link at the right of the section links, circled in red',
    body: (
      <>
        <p>
          Amounts are normally typed or uploaded on <Strong>Encode &amp; Upload Data</Strong>. If you spot a wrong
          amount while reading the report, click <Strong>Correct an amount…</Strong>, read the warning and turn on
          correction mode (an amber band shows while it is on). Click the amount in the current-year column, type
          the right figure, click <Strong>Review</Strong>, check the old and new amounts, then{' '}
          <Strong>Save correction</Strong>.
        </p>
        <p className="mt-2">
          On <Strong>Net Assets / Equity</Strong>, the same spot says <Strong>Edit balances…</Strong>: use it to
          correct the <Strong>Balance at January 1</Strong>.
        </p>
      </>
    ),
    tip: (
      <>
        Right after saving, an <Strong>Undo</Strong> button shows for 20 seconds. Correction mode turns off when you
        change {tw('office')} or year, and a locked year cannot be corrected.
      </>
    ),
  },
  {
    title: 'Check big changes from last year',
    image: pic('10-year-to-year'),
    alt: 'The Year-to-Year Check page with the Open report link circled in red',
    body: (
      <p>
        Open <Strong>Year-to-Year Check</Strong> in the left menu. It lists the accounts of the chosen{' '}
        {tw('office')} whose amount changed a lot from last year, biggest first. A big change is often a typing
        mistake, such as a missing or extra digit. Click <Strong>Open report</Strong> to see the account on the
        statement.
      </p>
    ),
    tip: (
      <>
        Choose <Strong>25%</Strong>, <Strong>50%</Strong> or <Strong>100%</Strong> to see more or fewer accounts.
        Changes under ₱1,000 are not listed.
      </>
    ),
    go: { tab: 'changes', label: 'Go to Year-to-Year Check' },
  },
];

const MENU_ITEMS: { name: string; what: string }[] = [
  { name: 'Encode & Upload Data', what: 'Type amounts or upload Excel files.' },
  { name: 'Single Office Report', what: 'See and print one office’s statements.' },
  { name: 'Region VI Consolidated', what: 'All offices added together.' },
  { name: 'Compare Offices Table', what: 'Every office side by side.' },
  { name: 'Status Board', what: 'Which offices have saved each statement, and which need checking.' },
  { name: 'Year-to-Year Check', what: 'Accounts that changed a lot from last year, to catch typing mistakes.' },
  { name: 'How to Install', what: 'Put the app on a Windows or Mac computer.' },
  { name: 'Appearance and Text Size', what: 'Light or dark screen, bigger or smaller text.' },
];

const GOOD_TO_KNOW: React.ReactNode[] = [
  <>
    Your data is saved <Strong>on this computer only</Strong>. It is not uploaded anywhere. The top bar shows{' '}
    <Strong>Saved</Strong> once your amounts are kept, or what is still open and not saved yet.
  </>,
  <>
    The desktop app makes a backup by itself when it closes and every 30 minutes (Documents →{' '}
    {IS_FUNDS_APP ? 'DepEd Fund Statements Backups' : 'DepEd FS Backups'}). To move your data to another computer,
    use <Strong>Settings → Your data → Back up data</Strong>, then <Strong>Restore from a file</Strong> there.
  </>,
  <>
    Made a big change by mistake? Click <Strong>Undo</Strong> in the bar at the bottom within 20 seconds. Lock a
    finished year in <Strong>Settings → Finished years</Strong> so it cannot be changed by accident.
  </>,
  <>
    Text too small? Click <Strong>A+</Strong> or <Strong>A++</Strong> at the bottom of the left menu.
    {IS_FUNDS_APP && (
      <>
        {' '}Tick <Strong>Easy view</Strong> there for bigger buttons, stronger colours and no animations.
      </>
    )}
  </>,
  <>
    Every <Strong>?</Strong> button in the app shows a short tip about that part of the page.
  </>,
  IS_FUNDS_APP ? (
    <>
      This is the <Strong>Regional Office (RO) Consolidation App</Strong>, for the funds of Regional Office VI (Regular, Provident,
      RELC, Trust). Add another fund in <Strong>Settings → Funds</Strong>. The{' '}
      <Strong>Regional Consolidation App</Strong>, for Region VI, is a separate app with its own data.
    </>
  ) : (
    <>
      The <Strong>Regional Office (RO) Consolidation App</Strong>, for the funds of Regional Office VI, is a separate app with its
      own data. Both are on the download page.
    </>
  ),
];

export const UserGuide: React.FC<{ onNavigateTab: (tab: ActiveTab) => void }> = ({ onNavigateTab }) => (
  <div className="space-y-6">
    {/* The left menu */}
    <section className="civic-card p-5 sm:p-6">
      <h2 className="font-display text-xl sm:text-2xl font-bold text-th-text flex items-center gap-2">
        <BookOpen className="w-6 h-6 text-th-accent-text shrink-0" />
        Getting around: the left menu
      </h2>
      <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,230px)_1fr] items-start">
        <img
          src={pic('01-left-menu')}
          alt="The left menu of the app, with Encode & Upload Data, the reports, How to Install, Appearance, Text Size and About & User Guide"
          loading="lazy"
          className="w-full max-w-[230px] mx-auto rounded-xl border border-th-border shadow-sm"
        />
        <div>
          <p className="text-base text-th-text leading-relaxed">
            Everything starts from the menu on the left. Click a name to open that page.{' '}
            <Strong>Settings</Strong> (saved data, {tw('offices')} and accounts) is at the top right of every page.
          </p>
          <dl className="mt-3 space-y-2.5">
            {MENU_ITEMS.map((m) => (
              <div key={m.name} className="rounded-lg bg-th-subtle/50 border border-th-border px-3.5 py-2.5">
                <dt className="text-base font-bold text-th-text">{tw(m.name)}</dt>
                <dd className="text-[0.95rem] text-th-muted leading-relaxed">{tw(m.what)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>

    {/* Picture steps */}
    <section aria-labelledby="guide-steps-heading" className="space-y-5">
      <div className="px-1">
        <h2 id="guide-steps-heading" className="font-display text-xl sm:text-2xl font-bold text-th-text">
          Making a report, step by step
        </h2>
        <p className="mt-1 text-base text-th-muted">
          In each picture, <Strong>the part to click is circled in red</Strong>.
        </p>
      </div>
      <ol className="space-y-5" aria-label="Steps for making a report">
        {STEPS.map((step, idx) => (
          <li key={step.title} className="civic-card p-5 sm:p-6">
            <div className="flex items-start gap-3 sm:gap-4">
              <span
                className="shrink-0 w-11 h-11 rounded-full bg-th-accent text-th-accent-fg flex items-center justify-center font-display font-bold text-xl"
                aria-hidden="true"
              >
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl font-bold text-th-text leading-snug">
                  <span className="sr-only">Step {idx + 1}: </span>
                  {tw(step.title)}
                </h3>
                <div className="mt-2 text-base text-th-text leading-relaxed">{step.body}</div>
                {step.tip && (
                  <p className="mt-3 flex gap-2 text-[0.95rem] text-th-muted leading-relaxed bg-th-surface border border-th-border rounded-lg px-3 py-2.5">
                    <Lightbulb className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
                    <span>{step.tip}</span>
                  </p>
                )}
                {step.go && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab(step.go!.tab)}
                    className="mt-3 inline-flex items-center min-h-[42px] px-4 rounded-lg bg-th-accent text-th-accent-fg text-sm font-bold hover:bg-th-accent-hover cursor-pointer"
                  >
                    {tw(step.go.label)}
                  </button>
                )}
              </div>
            </div>
            <img
              src={step.image}
              alt={step.alt}
              loading="lazy"
              className="mt-4 w-full max-w-[760px] mx-auto block rounded-xl border border-th-border shadow-sm"
            />
          </li>
        ))}
      </ol>
    </section>

    {/* Good to know */}
    <section className="civic-card p-5 sm:p-6">
      <h2 className="font-display text-xl sm:text-2xl font-bold text-th-text">Good to know</h2>
      <ul className="mt-3 space-y-2.5 text-base text-th-text leading-relaxed">
        {GOOD_TO_KNOW.map((item, i) => (
          <li key={i} className="flex gap-2.5">
            <Check className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  </div>
);
