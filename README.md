# DepEd Region VI Consolidation Apps

Apps for encoding, checking, combining and printing financial statements. They work offline, and all data stays on your own computer. There are two, installed separately:

| App | What it combines | Installer files |
| --- | --- | --- |
| **Regional Consolidation App** | Region VI: the Regional Office and the Schools Division Offices | `DepEd-RO6-Financial-Statements-…` |
| **Regional Office (RO) Consolidation App** | Regional Office VI's own funds: Regular, Provident, RELC and Trust (more can be added in **Settings → Funds**) | `DepEd-RO6-Fund-Statements-…` |

Both look and work the same. In the Regional Office (RO) Consolidation App, "office" becomes "fund": **Single Fund Report**, **Regional Office Consolidated** (headed like the Regional Office's own statements, "All Funds"), and **Compare Funds Table**. Each fund's statements name the fund where "All Funds" normally goes. The two apps keep separate data and separate backups.

---

## What you can do

| Task | Where in the app |
| --- | --- |
| Upload an Excel file, or type amounts | **Encode & Upload Data** |
| View, print or export one office's statements | **Single Office Report** |
| See all offices added together | **Region VI Consolidated** |
| Compare offices side by side | **Compare Offices Table** |
| See which offices are done for the year | **Status Board** |
| Find accounts that changed sharply from last year | **Year-to-Year Check** |
| Offices, accounts, saved data, locked years, change history, backups | **Settings** (top right) |
| Picture steps, welcome tour, feedback | **About & User Guide** |

**Statements:** Balance Sheet, Income & Expenses, Cash Flows, Net Assets / Equity, and Budget vs. Actual. Each can be shown **Detailed** or **Condensed**, printed on A4, or exported to Excel (with working formulas). **Print ▾ → Print all statements** makes one document of all five.

**Automatic checks:** the app checks that the statements agree with each other (for example, cash on the Balance Sheet matches the Cash Flows). The result is shown at the top right.

---

## Install the app

1. Go to the [download page](https://github.com/michaelalim/Revamped-version/releases/latest) and download the file for your computer:

   | Your computer | File (for either app) |
   | --- | --- |
   | **Windows** (most users) | `…-Windows-Setup-….exe` |
   | Windows, can't install programs | `…-Windows-Portable-….exe` |
   | **Mac** | `…-Mac-….dmg` |

2. **Windows:** double-click it, then **Next**, **Install**, **Finish**. **Mac:** drag the **DepEd** icon into **Applications**.
3. Open the app from the **DepEd icon**.

> **"Windows protected your PC"?** Click **More info**, then **Run anyway**.
> **Mac won't open it?** Right-click the app and choose **Open**.

Picture steps are in the app under **Help & User Guide → How to install on another computer** (the RO Consolidation App keeps its **How to Install** page). You can also install it from Chrome or Edge with the install icon in the address bar.

---

## Good to know

- **Saving:** amounts are saved automatically once you save them on the encode page or the upload review. The top bar shows **Saved**, or what is still open and not saved.
- **Backups:** the desktop app saves a backup when it closes and every 30 minutes, in **Documents → DepEd FS Backups** (last 10 days kept). **Settings → Your data** can also back up and restore by hand, for example to move to another computer.
- **Undo:** after saving, clearing, moving or deleting amounts, an **Undo** button shows for 20 seconds.
- **Locked years:** **Settings → Finished years** locks a final year so it can't be changed by mistake.
- **Fixing an amount on a report:** **Correct an amount…** (right of the section links) asks for a warning and a review before saving. On Net Assets / Equity, **Edit balances…** fixes the Balance at January 1.
- **Notes on accounts:** on the Single Office Report, the consolidated report and the Review Uploaded Excel File statement, point at an account and click the small note button to add a note for that office (or the consolidated report) and year. A saved note shows as a small amber **Note** tag beside the account; point at it or click it to read the note (the rows never move). Notes are not printed or put in Excel, and they are kept in backups. On the consolidated report, a blue tag such as **2 office notes** shows that offices wrote notes on that account in their own reports; point at it or click it to read them, with **Open report** for each office. The consolidated report's own note (or its add button) stays beside that tag. A note added while reviewing an upload belongs to that office and the newest year in the file. The **Notes** page lists every note (office, year, account, note) with a button to open its report. (Region VI app only.)
- **Status Board helpers:** **Copy list of offices not done** copies a plain list of the offices still missing a statement or with a check to look at, ready to paste into a message. When every office is complete, the board offers to **lock the year**. (Region VI app only.)
- **On the Single Office Report:** a line tells how many amounts of that year changed since the report was last opened on this computer (with **See what changed**), and a note appears when the earlier-year column is empty, with how to fill it. (Region VI app only.)
- **Keyboard shortcuts:** press **?** or click **Keyboard shortcuts** at the bottom of the left menu. Alt + 1 to 5 picks a statement, Alt + ↓ / ↑ moves to the next or previous office, Ctrl + P prints. (Region VI app only.)
- **Data Health Check** (Settings): one button looks for an old backup, amounts saved for a removed office, a Balance Sheet that does not balance, and depreciation still to be broken down, and says what to do for each. It changes nothing. (Region VI app only.)
- **Close without saving?** Every window where amounts are typed (Type amounts, Correct an amount, Break down depreciation, Edit balances, the upload review) asks before closing with Esc, ✕ or Cancel when something typed would be lost. (The Budget vs. Actual table keeps its own draft, so it does not ask.) (Region VI app only, except Type amounts in both apps.)
- **Amount as you type:** a small box under any amount box shows the amount with commas and in words ("Seven million … and 23/100"), and warns when it is 10 times bigger or smaller than the same account last year. Saving such an amount in Type amounts asks "Please check this amount" first; Correct an amount shows the same note before confirming. (Region VI app only.)
- **Same Excel file twice:** uploading a file whose content was already saved asks "This file was uploaded before" (which office, when), with Cancel or Review it again. (Region VI app only.)
- **Upload review marks differences:** when a file's earlier-year column differs from amounts already saved in the app, those amounts are marked (violet) with a note on what is saved. Nothing is changed by the mark. (Region VI app only.)
- **Upload review, Net Assets/Equity:** the six lines (Changes in Accounting Policy, Prior period errors, Other Adjustments, Surplus/(Deficit), Adjustment of net revenue, Others) can be clicked and changed like amounts on the other statements; the Restated Balance and Balance at December 31 follow. Balance at January 1 still comes from last year's December 31 (FY 2024 keeps its Edit button). (Region VI app only.)
- **Backup folder** (desktop app, Settings → Your data): **Change backup folder** picks another folder (a shared drive, a USB stick); automatic backups and **Back up data** files go there. **Use the Documents folder again** goes back to the usual place. If the chosen folder can't be reached, the usual place is used. (Region VI app only.)
- **Official data included:** `data/starting-data.json` holds the FY 2024 and FY 2025 amounts of all nine offices (backup of 2026-12-20, without its change history). New installs start with it; computers that already have data can bring it in with **Settings → Your data → Load official data**. FY 2024 and FY 2025 are **locked** (finished) in it: new installs start locked, and computers that already have data lock those two years once on the next start. Unlock one in **Settings → Finished years** if it must be changed; it stays unlocked.
- **Simpler layout (Region VI app only):** the left menu has six items. **Check & Compare** holds Status, Compare offices and Year to year as tabs; **Help & User Guide** includes How to install. Text size is set only in the left menu. Reports have one **View** menu (UACS codes, ₱0 lines, last year beside it, row guides), one **Excel** menu (this statement / all five) and one **Print** menu (this statement / all five / large-print copy). Settings has three groups: **Your data**, **Accounts**, **Offices & years**. The upload review shows the statement; **Show the rows of my file** opens the file's rows only when needed. The **Saved** badge in the top bar also shows the last backup ("backed up 2 days ago") and turns amber with **Back up now** when one is due, instead of the corner pop-up.
- **RO Consolidation App kept as it was:** Region VI changes since 2026-12-20 are not in the RO app (1.0.4 put back what had slipped in: Easy view, Year-to-Year column order, Cash Flow group headings and spacing, hover on every account line, bold group headings in Excel, the "Close without saving?" window in Type amounts and Break down, selecting an amount again after Alt+Tab). Only the new name and two bug fixes (typing in the upload review, and the "Load rows to form" button below) are shared.
- **Old batch-rows typing removed (both apps):** the hidden batch table on the Encode page is gone. The upload window's **Load rows to form** button (it sent rows to that hidden table, where they were never saved) is replaced by **Save FY …**. File rows with no matching account are now reported as not saved.
- **Office order:** Regional Office VI, Iloilo, Iloilo City, Passi City, Aklan, Antique, Capiz, Roxas, Guimaras (the official file order). Lists saved by older versions are put in this order on start; offices added in Settings come after them.
- **Recently opened** on the Encode page: the last three office / year / statement picks, one click to go back. (Region VI app only.)
- **Back up before closing?** (desktop app): when amounts changed since the last backup file, closing asks Back up now / Close without backup / Cancel. The automatic backup to Documents still happens as before. (Region VI app only.)
- **Cash Flows spacing** follows the official form: a blank line before each group, and the first group right under "Cash Inflows".
- **Leaving a line out of an upload:** in the upload review, click an account name on the statement and choose **Leave this line out of the upload** (Region VI app). Tick it again in **Edit accounts & amounts** to bring it back.
- **Combined depreciation:** when an office sends one *Aggregated Accumulated Depreciation* amount, the Balance Sheet shows it in red and the office is left out of the consolidated reports. **Break down into PPE accounts** (in the upload review before saving, or on the red line and in the notice above the Single Office Report) spreads it over the right Accumulated Depreciation accounts; once nothing is left, the red line goes away and the office is counted again. For rare cases, **Add an account not in the list** adds a new Accumulated Depreciation account under the property account it belongs to. (Region VI app only for now.)
- **Display ▾** above a statement: show zero rows, show UACS codes, **Row guides** (none, light lines or dotted lines, to follow a row across; off at first, never printed), and the statement's text size on screen.
- **Print ▾:** **Print official copy** for submission, or **Print for reading** for a large-print copy marked "Review copy".
- **Easier on the eyes:** **Text Size** is at the bottom of the left menu, with **Light / Dark**.
- **New fiscal year:** open the **Fiscal year** picker and choose **+ Add FY …**.
- **Updates:** when a new version is out, **Settings** shows a dot. Install the new file over the old one; your data stays.

---

## For developers

Requires [Node.js](https://nodejs.org/) 22 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app for development |
| `npm run lint` | Check for TypeScript errors |
| `npm run build` | Build the web app into `dist/` |
| `npm test` | Browser tests in `tests/e2e/` (build first; first time: `npx playwright install chromium`) |
| `npm run desktop:start` | Open the app in an Electron window |
| `npm run desktop:win` / `desktop:mac` | Build installers into `desktop/release/` |
| `npm run dev:funds`, `build:funds`, `desktop:win:funds`, `desktop:mac:funds` | The same for the Regional Office (RO) Consolidation App |

**Two apps, one code base:** `vite --mode funds` builds the Regional Office (RO) Consolidation App into `dist-funds/`. The differences (wording, default funds, headings, Excel detection, backup and data folders) are switched by `IS_FUNDS_APP` in `src/appVariant.ts`; `tw()` there turns "office" wording into "fund" wording. The desktop installer settings for it are in `desktop/electron-builder.funds.cjs`.

**New installers:** GitHub builds both apps (Windows and Mac) onto one download page. Run **Actions → Build Desktop Installers** on `main`, or push a version tag such as `v1.1.0`. It takes about 15 minutes; the tests run first and no installers are made if any fails. The new download page replaces the old one only when both Windows and Mac files are ready. **Version numbers** live in `desktop/package.json`: `"version"` for the Regional Consolidation App and `"fundsVersion"` for the Regional Office (RO) Consolidation App. Raise the version with every merge and rebuild: the middle number for new features (1.1.0 → 1.2.0), the last number for fixes only (1.1.0 → 1.1.1). The version shows in the installer file names, on the download page, in **Settings → Check for updates** and at the bottom of **About**.

**App names:** the apps show as **Regional Consolidation App** and **Regional Office (RO) Consolidation App** (window titles, shortcuts, Apps & features, disk image). The installer file names, the install folder, the Mac app name in Applications, the saved-data folder and the backup folders keep their earlier names, so updates install over the old copy and keep its data.

**Who can download:** this project is private, so only people signed in to GitHub with access can download or see updates. To make update notices work, create a public project and set the `UPDATES_REPO` variable and `UPDATES_TOKEN` secret (Contents: read and write on that project only) under **Settings → Secrets and variables → Actions**.

**Official starting data:** put a combined backup in `data/starting-data.json` (Regional Office (RO) Consolidation App: `data/starting-data-funds.json`; see `data/README.md`) and rebuild; new installs start with it.

**App icon:** replace `desktop/icons/deped-logo-source.png`, then run `pip install pillow` and `python3 desktop/icons/make-icons.py`.

**Built with** React, TypeScript, Vite, Tailwind CSS, SheetJS and Electron.

```text
src/
  App.tsx        Page layout and saved data
  components/    Screens and their parts
  data/          Default offices and chart of accounts
  utils/         Calculations, checks, Excel import/export
desktop/         Desktop app and installer settings
docs/reference/  Sample statement PDFs (not shipped)
```

Open to-dos are in [TODO.md](TODO.md).
