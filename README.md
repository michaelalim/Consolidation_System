# DepEd Region VI Financial Statement System

Apps for encoding, checking, combining and printing financial statements. They work offline, and all data stays on your own computer. There are two, installed separately:

| App | What it combines | Installer files |
| --- | --- | --- |
| **Financial Statements** | Region VI: the Regional Office and the Schools Division Offices | `DepEd-RO6-Financial-Statements-…` |
| **Fund Statements** | Regional Office VI's own funds: Regular, Provident, RELC and Trust (more can be added in **Settings → Funds**) | `DepEd-RO6-Fund-Statements-…` |

Both look and work the same. In the Fund Statements app, "office" becomes "fund": **Single Fund Report**, **Regional Office Consolidated** (headed like the Regional Office's own statements, "All Funds"), and **Compare Funds Table**. Each fund's statements name the fund where "All Funds" normally goes. The two apps keep separate data and separate backups.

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

Picture steps are in the app under **How to Install**. You can also install it from Chrome or Edge with the install icon in the address bar.

---

## Good to know

- **Saving:** amounts are saved automatically once you save them on the encode page or the upload review. The top bar shows **Saved**, or what is still open and not saved.
- **Backups:** the desktop app saves a backup when it closes and every 30 minutes, in **Documents → DepEd FS Backups** (last 10 days kept). **Settings → Your data** can also back up and restore by hand, for example to move to another computer.
- **Undo:** after saving, clearing, moving or deleting amounts, an **Undo** button shows for 20 seconds.
- **Locked years:** **Settings → Finished years** locks a final year so it can't be changed by mistake.
- **Fixing an amount on a report:** **Correct an amount…** (right of the section links) asks for a warning and a review before saving. On Net Assets / Equity, **Edit balances…** fixes the Balance at January 1.
- **Notes on accounts:** on the Single Office Report, the consolidated report and the Review Uploaded Excel File statement, point at an account and click the small note button to add a note for that office (or the consolidated report) and year. Notes show in amber under the account on screen only; they are not printed or put in Excel, and they are kept in backups. A note added while reviewing an upload belongs to that office and the newest year in the file, so it shows on the Single Office Report once saved. Click the note icon to edit or delete. (Region VI app only.)
- **Leaving a line out of an upload:** in the upload review, click an account name on the statement and choose **Leave this line out of the upload** (Region VI app). Tick it again in **Edit accounts & amounts** to bring it back.
- **Combined depreciation:** when an office sends one *Aggregated Accumulated Depreciation* amount, the Balance Sheet shows it in red and the office is left out of the consolidated reports. **Break down into PPE accounts** (in the upload review before saving, or on the red line and in the notice above the Single Office Report) spreads it over the right Accumulated Depreciation accounts; once nothing is left, the red line goes away and the office is counted again. For rare cases, **Add an account not in the list** adds a new Accumulated Depreciation account under the property account it belongs to. (Region VI app only for now.)
- **Display ▾** above a statement: show zero rows, show UACS codes, **Row guides** (none, light lines or dotted lines, to follow a row across; off at first, never printed), and the statement's text size on screen.
- **Print ▾:** **Print official copy** for submission, or **Print for reading** for a large-print copy marked "Review copy".
- **Easier on the eyes:** **Text Size** and **Easy view** (bigger buttons, stronger contrast) are at the bottom of the left menu, with **Light / Dark**.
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
| `npm run dev:funds`, `build:funds`, `desktop:win:funds`, `desktop:mac:funds` | The same for the Fund Statements app |

**Two apps, one code base:** `vite --mode funds` builds the Fund Statements app into `dist-funds/`. The differences (wording, default funds, headings, Excel detection, backup and data folders) are switched by `IS_FUNDS_APP` in `src/appVariant.ts`; `tw()` there turns "office" wording into "fund" wording. The desktop installer settings for it are in `desktop/electron-builder.funds.cjs`.

**New installers:** GitHub builds both apps (Windows and Mac) onto one download page. Run **Actions → Build Desktop Installers** on `main`, or push a version tag such as `v1.1.0`. It takes about 15 minutes; the tests run first and no installers are made if any fails. The new download page replaces the old one only when both Windows and Mac files are ready. **Version numbers** live in `desktop/package.json`: `"version"` for the Financial Statements app and `"fundsVersion"` for the Fund Statements app. Raise the version with every merge and rebuild: the middle number for new features (1.1.0 → 1.2.0), the last number for fixes only (1.1.0 → 1.1.1). The version shows in the installer file names, on the download page, in **Settings → Check for updates** and at the bottom of **About**.

**Who can download:** this project is private, so only people signed in to GitHub with access can download or see updates. To make update notices work, create a public project and set the `UPDATES_REPO` variable and `UPDATES_TOKEN` secret (Contents: read and write on that project only) under **Settings → Secrets and variables → Actions**.

**Official starting data:** put a combined backup in `data/starting-data.json` (Fund Statements app: `data/starting-data-funds.json`; see `data/README.md`) and rebuild; new installs start with it.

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
