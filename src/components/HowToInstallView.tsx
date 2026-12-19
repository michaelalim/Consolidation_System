import React, { useState } from 'react';
import { IS_FUNDS_APP } from '../appVariant';
import { Check, Copy, ExternalLink, Info, Lightbulb } from 'lucide-react';
import { RELEASES_REPO } from '../hooks/useUpdateCheck';

const DOWNLOAD_PAGE_URL = `https://github.com/${RELEASES_REPO}/releases/latest`;
const ADDRESS_TO_TYPE = `github.com/${RELEASES_REPO}/releases`;
// Installer file names on the download page (the funds app has its own).
const FILE_STEM = IS_FUNDS_APP ? 'DepEd-RO6-Fund-Statements' : 'DepEd-RO6-Financial-Statements';
const WINDOWS_FILE = `${FILE_STEM}-Windows-Setup-1.0.0.exe`;
const PORTABLE_FILE = `${FILE_STEM}-Windows-Portable-1.0.0.exe`;
const MAC_FILE = `${FILE_STEM}-Mac-1.0.0.dmg`;

interface Step {
  title: string;
  image: string;
  alt: string;
  body: React.ReactNode;
  tip?: React.ReactNode;
}

const Strong: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <strong className="font-bold text-th-text">{children}</strong>
);

const FileName: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code className="font-mono text-[0.92em] font-semibold text-th-accent-text bg-th-accent-soft px-1.5 py-0.5 rounded [overflow-wrap:anywhere]">
    {children}
  </code>
);

const CopyAddress: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ADDRESS_TO_TYPE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the address is still shown to type by hand.
    }
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="font-mono text-base font-bold text-th-text bg-th-subtle border border-th-border-strong rounded-lg px-3 py-2 [overflow-wrap:anywhere]">
        {ADDRESS_TO_TYPE}
      </span>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-lg border border-th-border-strong bg-th-surface text-sm font-bold text-th-text hover:bg-th-subtle cursor-pointer"
      >
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
};

const STEPS: Step[] = [
  {
    title: 'Open your internet browser',
    image: '/install-guide/step1-open-browser.svg',
    alt: 'The Windows taskbar with the Microsoft Edge and Google Chrome icons circled',
    body: (
      <p>
        Look at the bar at the bottom of your screen. Click <Strong>Microsoft Edge</Strong> (the
        blue-green swirl) or <Strong>Google Chrome</Strong> (the red, yellow and green circle).
      </p>
    ),
  },
  {
    title: 'Go to the download page',
    image: '/install-guide/step2-type-address.svg',
    alt: 'The browser address bar circled, with the download page address typed in',
    body: (
      <>
        <p>
          Click the long bar at the top of the browser. Type this address, then press{' '}
          <Strong>Enter</Strong> on your keyboard:
        </p>
        <CopyAddress />
        <p className="mt-3">
          Already using this app in a browser on that computer? Just click this button instead:
        </p>
        <a
          href={DOWNLOAD_PAGE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg bg-th-accent text-th-accent-fg text-base font-bold hover:bg-th-accent-hover"
        >
          <ExternalLink className="w-4 h-4" />
          Open the download page
        </a>
      </>
    ),
  },
  {
    title: 'Click the Windows file',
    image: '/install-guide/step3-click-windows-file.svg',
    alt: 'The list of files on the download page, with the Windows-Setup file circled',
    body: (
      <p>
        Scroll down to the list called <Strong>Assets</Strong>. Click the file whose name ends with{' '}
        <FileName>Windows-Setup-1.0.0.exe</FileName>. It starts downloading.
      </p>
    ),
    tip: <>Do not click the Mac file or the “Source code” files. They will not work on Windows.</>,
  },
  {
    title: 'Open the file you downloaded',
    image: '/install-guide/step4-open-file.svg',
    alt: 'The browser downloads box, with "Open file" circled',
    body: (
      <p>
        Wait until the download is done. A small box appears at the top right of the browser. Click{' '}
        <Strong>Open file</Strong>.
      </p>
    ),
    tip: (
      <>
        Box gone? Open <Strong>File Explorer</Strong> (the yellow folder on the bottom bar), click{' '}
        <Strong>Downloads</Strong>, then double-click the file.
      </>
    ),
  },
  {
    title: 'Blue box? Click “More info”, then “Run anyway”',
    image: '/install-guide/step5-run-anyway.svg',
    alt: 'The blue "Windows protected your PC" box: first "More info" is circled, then "Run anyway"',
    body: (
      <p>
        Windows may show a blue box that says <Strong>“Windows protected your PC”</Strong>. First
        click <Strong>More info</Strong>. Then click <Strong>Run anyway</Strong>.
      </p>
    ),
    tip: (
      <>
        This box appears because the app is not from a big software company. It is OK to continue
        if you got the file from the download page in step 2. No blue box? Go to the next step.
      </>
    ),
  },
  {
    title: 'Click “Yes”',
    image: '/install-guide/step6-click-yes.svg',
    alt: 'The "Do you want to allow this app to make changes" box, with "Yes" circled',
    body: (
      <p>
        Windows asks: <Strong>“Do you want to allow this app to make changes to your device?”</Strong>{' '}
        Click <Strong>Yes</Strong>.
      </p>
    ),
    tip: (
      <>
        Does it ask for a password you don&apos;t know? Ask your office&apos;s IT person to help, or
        use the no-install file in “Having a problem?” below.
      </>
    ),
  },
  {
    title: 'Click “Install”',
    image: '/install-guide/step7-click-install.svg',
    alt: 'The setup window, with the "Install" button circled',
    body: (
      <p>
        The setup window opens. You do not need to change anything. Click <Strong>Install</Strong>{' '}
        and wait a few seconds.
      </p>
    ),
  },
  {
    title: 'Click “Finish”',
    image: '/install-guide/step8-click-finish.svg',
    alt: 'The last setup window, with the "Finish" button circled',
    body: (
      <p>
        Click <Strong>Finish</Strong>. The app opens by itself. You are done!
      </p>
    ),
  },
  {
    title: 'Open the app any time',
    image: '/install-guide/step9-open-app.svg',
    alt: 'The DepEd app icon on the computer desktop, circled',
    body: (
      <p>
        Next time, just <Strong>double-click the DepEd icon</Strong> on your desktop. You can also find
        it by clicking the <Strong>Start</Strong> button and typing <Strong>DepEd</Strong>.
      </p>
    ),
  },
];

const PROBLEMS: { q: string; a: React.ReactNode }[] = [
  {
    q: 'My computer will not let me install it.',
    a: (
      <>
        Use the no-install file instead. In step 3, click the file ending with{' '}
        <FileName>Windows-Portable-1.0.0.exe</FileName>. Double-click it and the app opens right away.
        You can keep it on your desktop or a USB drive.
      </>
    ),
  },
  {
    q: 'I can’t find the file I downloaded.',
    a: (
      <>
        Open <Strong>File Explorer</Strong> (the yellow folder on the bottom bar) and click{' '}
        <Strong>Downloads</Strong> on the left side.
      </>
    ),
  },
  {
    q: 'Will I lose my work if I install a newer version?',
    a: (
      <>
        No. Your saved data stays on your computer. Just repeat these steps with the newest file.
      </>
    ),
  },
  {
    q: 'I use a Mac, not Windows.',
    a: (
      <>
        In step 3, download the file ending with <FileName>Mac-1.0.0.dmg</FileName>. Double-click it,
        then drag the DepEd icon into the <Strong>Applications</Strong> folder. The first time, right-click
        the app and choose <Strong>Open</Strong>.
      </>
    ),
  },
];

/**
 * The Windows picture steps and "Having a problem?" answers. Used on the How to Install page,
 * and in Settings, so both always show the same guide.
 * `compact` fits smaller spaces (Settings).
 */
export const WindowsInstallSteps: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const card = compact
    ? 'rounded-xl border border-th-border bg-th-subtle/40 p-4'
    : 'civic-card p-5 sm:p-6';
  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      <ol className={compact ? 'space-y-3' : 'space-y-5'} aria-label="Steps to install on Windows">
        {STEPS.map((step, idx) => (
          <li key={step.title} className={card}>
            <div className="flex items-start gap-3 sm:gap-4">
              <span
                className={`shrink-0 rounded-full bg-th-accent text-th-accent-fg flex items-center justify-center font-display font-bold ${
                  compact ? 'w-9 h-9 text-lg' : 'w-11 h-11 text-xl'
                }`}
                aria-hidden="true"
              >
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h3
                  className={`font-display font-bold text-th-text leading-snug ${
                    compact ? 'text-lg' : 'text-xl'
                  }`}
                >
                  <span className="sr-only">Step {idx + 1}: </span>
                  {step.title}
                </h3>
                <div className="mt-2 text-base text-th-text leading-relaxed">{step.body}</div>
                {step.tip && (
                  <p className="mt-3 flex gap-2 text-[0.95rem] text-th-muted leading-relaxed bg-th-surface border border-th-border rounded-lg px-3 py-2.5">
                    <Lightbulb className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
                    <span>{step.tip}</span>
                  </p>
                )}
              </div>
            </div>
            <img
              src={step.image}
              alt={step.alt}
              loading="lazy"
              className={`mt-4 w-full mx-auto block rounded-xl border border-th-border ${
                compact ? 'max-w-[560px]' : 'max-w-[640px]'
              }`}
            />
          </li>
        ))}
      </ol>

      <section className={card}>
        <h2 className="font-display text-xl font-bold text-th-text flex items-center gap-2">
          <Info className="w-5 h-5 text-th-accent-text" />
          Having a problem?
        </h2>
        <dl className="mt-4 space-y-4">
          {PROBLEMS.map((p) => (
            <div key={p.q}>
              <dt className="text-base font-bold text-th-text">{p.q}</dt>
              <dd className="mt-1 text-base text-th-muted leading-relaxed">{p.a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-sm text-th-muted">
          Full file names: <FileName>{WINDOWS_FILE}</FileName>, <FileName>{PORTABLE_FILE}</FileName>,{' '}
          <FileName>{MAC_FILE}</FileName>
        </p>
      </section>
    </div>
  );
};

/** Short "what you need" list shown before the steps. */
export const BeforeYouStart: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <section className={compact ? 'rounded-xl border border-th-border bg-th-subtle/40 p-4' : 'civic-card p-5 sm:p-6'}>
    <h2 className="font-display text-xl font-bold text-th-text">Before you start</h2>
    <ul className="mt-3 space-y-2 text-base text-th-text leading-relaxed">
      <li className="flex gap-2.5">
        <Check className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          You need a <Strong>Windows computer</Strong> that is connected to the <Strong>internet</Strong>.
        </span>
      </li>
      <li className="flex gap-2.5">
        <Check className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          It takes about <Strong>5 minutes</Strong>. You only do this <Strong>once</Strong>.
        </span>
      </li>
      <li className="flex gap-2.5">
        <Check className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          Follow the steps in order. In each picture, <Strong>click what is circled in red</Strong>.
        </span>
      </li>
    </ul>
  </section>
);

export const HowToInstallView: React.FC = () => (
  <div className="space-y-6 max-w-4xl">
    <BeforeYouStart />
    <WindowsInstallSteps />
  </div>
);
