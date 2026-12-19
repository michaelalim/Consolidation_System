# DepEd Region VI Financial Statement System

An app for encoding, checking, combining and printing the financial statements of **DepEd Regional Office VI** and its **Schools Division Offices**.

It works offline, and all data stays on your own computer.

---

## What you can do

| Task | Where in the app |
| --- | --- |
| Upload an Excel file, or type amounts in a statement-shaped form | **Encode & Upload Data** |
| View and print one office's statements | **Single Office Report** |
| See all offices added together | **Region VI Consolidated** |
| Compare offices side by side | **Compare Offices Table** |
| See which offices are done for the year (✓ done, ⚠ check, — missing), and print it as a checklist | **Status Board** |
| Find accounts that changed sharply from last year (often a typing mistake) | **Year-to-Year Check** |
| Manage offices, accounts and saved data (**Data Bank**), lock finished years, see **Change History** | **Settings** (top right) |
| Put the app on a Windows computer (picture steps) | **How to Install** |
| Learn how to use the app (picture steps, welcome tour) and email feedback | **About & User Guide** (bottom of the left menu) |

**Supported statements**

1. Balance Sheet (Statement of Financial Position)
2. Income & Expenses (Statement of Financial Performance)
3. Cash Flows (Statement of Cash Flows)
4. Net Assets / Equity (Statement of Changes in Net Assets/Equity)
5. Budget vs. Actual (Statement of Comparison of Budget and Actual Amounts)

Each statement can be shown **Detailed** (every account) or **Condensed** (main group totals), printed, or exported to Excel. **Print all statements** prints (or saves as one PDF) all five statements for the office or region, with the condensed versions of the Financial Position, Financial Performance and Cash Flows right after their detailed versions, each on its own page, with page numbers.

**Automatic checks:** the app checks that the statements agree with each other. For example, it checks that cash on the Balance Sheet matches cash on the Cash Flows statement. The result is shown at the top right (for example, "All 12 checks passed").

---

## Install the app

### Option 1: Download the installer (easiest)

For picture-by-picture steps, open **How to Install** in the app's left menu.

1. Go to the [download page](https://github.com/michaelalim/Revamped-version/releases/latest).
2. Download the file for your computer:

   | Your computer | Download this file |
   | --- | --- |
   | **Windows PC** (most users) | `DepEd-RO6-Financial-Statements-Windows-Setup-….exe` |
   | Windows PC where you can't install programs | `DepEd-RO6-Financial-Statements-Windows-Portable-….exe` (no installation needed) |
   | **Mac** (any Mac) | `DepEd-RO6-Financial-Statements-Mac-….dmg` |

3. **Windows:** double-click the file, then click **Next**, **Install** and **Finish**.
   **Mac:** double-click the file and drag the **DepEd** icon into **Applications**.
4. Open the app from the **DepEd icon** on your desktop, Start menu or Applications folder.

> **If Windows says "Windows protected your PC":** click **More info**, then **Run anyway**.
> This warning appears because the installer is not commercially signed.
>
> **If a Mac says the app can't be opened:** right-click the app and choose **Open**.
> If that doesn't work, go to **System Settings → Privacy & Security** and click **Open Anyway**.
>
> **If your laptop blocks the installer completely**, open the app in Google Chrome or Microsoft Edge instead.
> Then install it from the browser, as in Option 2.

### Option 2: Install from your web browser

While the app is open in Chrome or Edge, click the **install icon** at the right end of the address bar (a small screen with a down arrow), then **Install**. In Safari on a Mac, choose **File → Add to Dock**.

---

## Good to know

- **Your data is saved in this browser or app on this computer only.** It is not uploaded anywhere.
- **Back up regularly:** **Settings → Your data → Back up data** saves everything (amounts, notes, offices, accounts and remembered Excel matches) in one file. **Restore from a file** brings it back on any computer: tick the offices to add (other offices stay as they are), or replace everything. **Export Data Bank** still makes a readable Excel copy of the amounts. **Settings → Your data** shows when the last backup was made. If there are saved amounts and no backup in the last 7 days, a small card at the bottom left offers **Back up now** (**Remind me later** hides it for 3 days).
- **Automatic backups (desktop app):** the app saves a backup when it closes and every 30 minutes, in **Documents → DepEd FS Backups** (one file per day, the last 10 days kept). **Settings → Your data → Open backup folder** opens it, and **Restore from a file** brings one back.
- **Undo:** right after saving amounts (Type amounts or Upload), clearing an office's year, moving or copying data, or deleting data, a bar at the bottom says what changed with an **Undo** button for 20 seconds.
- **Balance warning:** printing or exporting a Balance Sheet that doesn't balance (or exporting/printing all statements) first says by how much it is off, with **Continue anyway** or **Go back**.
- **Working as a team:** one person collects everyone's backups (**Restore → add their offices**), then saves one combined backup as the project's official data in `data/starting-data.json` (see `data/README.md`) and rebuilds the installers. New installs start with that data, every copy picks up its remembered Excel matches, and others can bring the amounts in with **Settings → Your data → Load official data**.
- **Uploaded an Excel file with a mistake?** The **things to check** box at the top lists each problem with one button to fix it. You can also click any amount right on the **Preview statement** to change it (Enter saves), or click an **account name** to browse the accounts and move that line to another one. Keep **Remember this** ticked and, once you save the upload, later files put that Excel name there by themselves. If an account is marked **Twice in your file**, click that label to move either row or combine them. Before saving, you can open **Edit accounts & amounts** and click any account or amount to change it. Changed amounts turn yellow, and **Undo** puts back the Excel value. The balance check at the top updates as you type. If a total doesn't match, click **Show in Excel** to open your sheet beside the window (click **Hide** to fold it away).
- **Encode & Upload Data** has two ways in: **Upload Excel** (recommended) and **Type amounts**, which lists the statement's accounts in statement order. Changed amounts turn yellow, Enter moves to the next box, and the Balance Sheet shows whether it balances as you type. Everything saved for an office is listed in **Settings → Data Bank**, which can also clear one office's year.
- **Finished years:** **Settings → Finished years** locks a year once it is final. A locked year can't be typed over, uploaded over, moved or deleted (uploads only compare) until it is unlocked. Locked years show 🔒 in the Fiscal year picker.
- **Inventory allowances:** the statements leave out empty "Allowance for Impairment" lines under Inventories. To list them, tick **Settings → Display options → Show allowances under Inventories**. An allowance with an amount always shows.
- **Impairment losses:** empty "Accumulated Impairment Losses" lines are left out the same way. To list them, tick **Show empty impairment losses** in the same place.
- **Finding your place:** on the Detailed Balance Sheet, point at any line of an account to highlight it together with its depreciation and Net Value. The highlight is never printed.
- **Printing:** statements are always one A4 page wide and use as many pages as needed. An account is kept on one page with its Net Value, and the text size adjusts slightly when the last page would hold only a few lines.
- **Balance at January 1 (Net Assets/Equity):** FY 2024 keeps its own January 1 amount; from FY 2025 on it is the previous year's December 31. To correct it, open **Single Office Report → Net Assets / Equity → Edit balances** (or **Edit** beside the line). The dialog offers the Balance Sheet figures to match and, for FY 2025 and later, asks whether to correct the FY 2024 opening balance or record the difference under Prior period errors. Undo works as usual.
- **Easier reading:** on screen, a faint dotted line runs from each account name to its amounts (printouts stay plain). **Easy view** (left menu, under Text Size) gives stronger contrast, bigger buttons and boxes, thick outlines and no animations. The top bar always shows a small **Saved** note (with the time of the last save), or what is still open and not saved.
- **Print for reading:** a large-print copy of the statement on screen, marked "Review copy – not for submission", for checking on paper. It is under **Print ▾ → Print for reading**; **Print official copy** is unchanged.
- **Statement toolbar:** one row: find an account, **Detailed / Condensed**, **Display ▾** (Show zero rows, Show UACS codes, statement text size) and, on the right, **Export Excel ▾** and **Print ▾** (Print official copy, Print for reading, Print all statements). On wide screens the year headings stay at the top while you scroll a long statement.
- **Correcting an amount on the Single Office Report:** deliberately takes several steps. Click the quiet **Correct an amount…** link at the right of the section links (on Net Assets / Equity that spot holds **Edit balances…** for the Balance at January 1 instead), read the warning and turn on correction mode (an amber banner shows while it is on). Click an amount in the current-year column, type the correct figure, click **Review**, check the old and new amounts, then **Save correction**. Undo works right after. Correction mode turns off when you change office or year, and is not available for a locked year.
- **UACS codes:** tick **Show UACS codes** above a statement (or tick it on the upload preview) to show each account's code in small text after its name (the names keep their usual indentation). Printouts follow the same choice; in Excel files the code is placed before the name. Detailed Balance Sheet and Income & Expenses only.
- **Change History:** **Settings → Change History** lists every change to saved amounts (who did what is not tracked, only what changed and when), with the old and new amount. It is kept on this computer and included in backups.
- **Welcome tour:** a short tour shows the main parts the first time the app opens. Run it again from **About & User Guide → Show the welcome tour**.
- **Feedback:** **About & User Guide → Send feedback** opens your email app with the message ready to send. No sign-in is needed.
- **Excel export:** exporting the Balance Sheet, Income & Expenses or Cash Flows gives one workbook with the **detailed** sheet and the **condensed** sheet. Totals are Excel formulas, and the condensed amounts point at the detailed sheet, so fixing an amount in Excel updates every total and the condensed sheet too. A formula is only used when it gives the same figure as the app; otherwise the plain amount stays. **Export whole financial statement** gives all 8 sheets.
- **Downloads:** after an Excel export or a backup, a small notice at the bottom right says the file is saved and where. In the desktop app it shows the folder, with **Open** and **Show in folder** buttons. It closes by itself after a few seconds.
- **Statement headings** are always made from the office and fiscal year you choose, so a wrong heading in an uploaded Excel file doesn't matter.
- **Notes on condensed statements:** click a light-blue box (✎) in the **Note** column of the condensed Balance Sheet or Income & Expenses and type, for example `6a`. The boxes don't show when printed.
- **Sub-accounts** (for example CNA, PEI and PBB under Other Bonuses and Allowances) are saved separately when your Excel file lists them. On the Detailed Income & Expenses statement, click **▾** next to the parent account to show them as one line, and **▸** to show them again.
- **Fiscal years** 2024 to 2026 are listed. To work on a new year, open the **Fiscal year** picker at the top and choose **+ Add FY 2027** (it always offers the next year).
- **Updates:** the desktop app checks the download page when it opens. If there is a newer version, the **Settings** button shows a dot, and **Settings → Download update** opens the download page. Install the new file over the old one; your saved data stays.
- **Light or dark:** the app opens in dark mode. Switch with **Light / Dark** at the bottom of the left menu.
- **Text too small?** Use the **Text Size** buttons (A- to A++) at the bottom of the left menu. The statement pages and the uploaded-workbook review also have their own **Statement text** buttons, which change only the statement on screen (not printouts) and are remembered separately.

---

## For developers

**Requirements:** [Node.js](https://nodejs.org/) 22 or newer.

```bash
git clone https://github.com/michaelalim/Revamped-version.git
cd Revamped-version
npm install
npm run dev          # opens on http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app for development |
| `npm run lint` | Check for TypeScript errors |
| `npm run build` | Build the web app into `dist/` |
| `npm test` | Run the browser tests in `tests/e2e/` against the built app (run `npm run build` first; the first time, `npx playwright install chromium`) |
| `npm run desktop:app` | Create a desktop shortcut that opens the app in its own window |
| `npm run desktop:start` | Open the app in a desktop (Electron) window |
| `npm run desktop:win` | Build the Windows installer into `desktop/release/` |
| `npm run desktop:mac` | Build the Mac installer into `desktop/release/` |

### Making a new installer

GitHub builds the Windows and Mac installers for you, so you don't need a Windows PC or a Mac to make them.

The build does **not** start by itself when you merge to `main`. Start it in one of two ways:

- **By hand:** open the **Actions** tab, choose **Build Desktop Installers**, pick the `main` branch and click **Run workflow**.
- **With a version tag:** push a tag such as `v1.1.0` (for example `git tag v1.1.0` then `git push origin v1.1.0`). That version also keeps its own download page.

Then:

1. Wait about 10–15 minutes until the run shows a green tick. While it runs, people still see the previous installers.
2. Each installer is uploaded straight to a hidden (draft) download page. When both the Windows and Mac files are there, the previous page is removed and the new one goes public as the [latest download page](https://github.com/michaelalim/Revamped-version/releases/latest). Version-tag pages are kept.
3. If a build fails, the previous installers stay up and the unfinished page stays hidden (you can delete it on the Releases page).

Each installer remembers which GitHub build made it, and the download page notes the newest build number in a hidden line, so the app can tell when an update is available.

To give a new installer a new version number, change `"version"` in `desktop/package.json` (for example `1.0.0` to `1.1.0`) before you start the build.

### Who can download

This project is private, so the download page, and the app's **Check for updates**, only work for people signed in to GitHub with access to it. To let anyone download the installers, make the project public (**Settings → General → Danger Zone → Change visibility**), or publish the installers to a separate public project (this needs a change to the build workflow).

**Update notice without making the project public:** create an empty **public** project (for example `deped-fs-updates`, with a README so it has one commit), add a repository **variable** `UPDATES_REPO` (for example `michaelalim/deped-fs-updates`) and a **secret** `UPDATES_TOKEN` (a fine-grained token with *Contents: read and write* on that public project only) in this project's **Settings → Secrets and variables → Actions**. Each build then posts only its build number there, never the installers. The desktop app reads it and shows a bar saying a new version is available, with a **Download update** button that opens this project's download page (people still need to be signed in to GitHub with access).

### Tests

The build workflow runs the tests first (`npm run lint`, `npm run build`, `npm test`) and makes no installers if any fails. The **Tests** workflow runs them on every pull request. They check that the Balance Sheet totals add up, that every Excel formula gives the app's own figure, that Print all has 8 pages, the balance warning, the backup reminder and Undo.

### App icon

The app icon is the DepEd logo in `desktop/icons/deped-logo-source.png`. To change it, replace that file (a larger image gives sharper icons) and run:

```bash
pip install pillow
python3 desktop/icons/make-icons.py
```

This rebuilds the icon for the Windows and Mac apps, the installer, and the browser-installed app. Commit the new files, then make a new installer.

**Built with:** React, TypeScript, Vite, Tailwind CSS and SheetJS (for Excel). It is installable as an offline web app (PWA) and as a desktop app (Electron).

**Where things are**

```text
src/
  App.tsx        Main app: page layout and saved data
  components/    Screens and their parts
  data/          Default offices and the COA chart of accounts
  utils/         Statement calculations, audit checks, Excel import/export
  live_edit/     Live statement preview shown during data entry
  context/       Light/dark mode and text size
desktop/         Desktop app and installer settings
docs/reference/  Sample statement PDFs used as reference (not shipped with the app)
```

The full history of changes is in the Git commit log.

Open to-dos and decisions are listed in [TODO.md](TODO.md).
