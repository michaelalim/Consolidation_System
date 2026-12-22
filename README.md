# DepEd Region VI Consolidation Apps

Two desktop apps for encoding, checking, combining and printing financial statements. They work offline, and your data stays on your own computer.

| App | What it combines | Installer files start with |
| --- | --- | --- |
| **Regional Consolidation App** | The Regional Office and the eight Schools Division Offices of Region VI | `DepEd-RO6-Financial-Statements-` |
| **Regional Office (RO) Consolidation App** | The Regional Office's own funds: Regular, Provident, RELC and Trust | `DepEd-RO6-Fund-Statements-` |

The two apps work alike (the Region VI app has a calmer, flatter look since version 1.8.0). Each one keeps its own data and backups. In the RO app, "office" becomes "fund".

---

## Install

1. Open the [download page](https://github.com/michaelalim/Revamped-version/releases/latest) and get the file for your computer:
   - **Windows:** `…-Windows-Setup-….exe`, or `…-Windows-Portable-….exe` if you can't install programs
   - **Mac:** `…-Mac-….dmg`
2. **Windows:** double-click the file, then click **Next**, **Install** and **Finish**. **Mac:** drag the **DepEd** icon into **Applications**.
3. Open the app from the **DepEd** icon.

> **"Windows protected your PC"?** Click **More info**, then **Run anyway**.
> **Mac won't open it?** Right-click the app and choose **Open**.

**Updating:** when a new version is out, a dot appears on **Settings**. Install the new file over the old one. Your data stays.

---

## Using the app

| To… | Go to |
| --- | --- |
| Upload an Excel file or type amounts | **Encode & Upload Data** |
| View, print or export one office's statements | **Single Office Report** |
| See all offices added together | **Region VI Consolidated** |
| See which offices are done, compare offices, check year-to-year changes | **Check & Compare** |
| Read and open notes written on accounts | **Notes** |
| Manage your data, accounts, offices and years | **Settings** (top right) |
| Picture steps, install help and the welcome tour | **Help & User Guide** |

**The five statements:** Balance Sheet, Income & Expenses, Cash Flows, Net Assets / Equity, and Budget vs. Actual. Each can be shown **Detailed** or **Condensed**. Use the **View**, **Print** and **Excel** menus above a statement for one statement or all five. Excel files keep working formulas. Printouts use smaller text like the official COA copies, without page numbers, always in black and white even in Dark mode (Region VI app). Print on A4 paper at 100% scale. The heading ends with "(With Comparative Figures of 2024)" when the earlier year is shown (Region VI app). On screen the statement is about A4 wide, on a soft off-white page in Dark mode (Region VI app). When a Balance Sheet balances, the Balance Check is one short line; when it does not, the full box shows the difference.

**Built-in checks:** the app checks that the statements agree with each other and shows the result at the top right.

---

## Keeping your data safe

- **Saving:** amounts are saved when you click Save. The **Saved** badge in the top bar also shows your last backup. It turns amber, with **Back up now**, when a backup is due.
- **Automatic backups:** the desktop app backs up every 30 minutes and when it closes. Backups go to **Documents → DepEd FS Backups** and the last 10 days are kept. You can pick another folder, such as a shared drive, in **Settings → Your data**.
- **Undo:** after you save, clear, move or delete amounts, an **Undo** button shows for 20 seconds.
- **Locked years:** FY 2024 and FY 2025 are locked so they can't be changed by mistake. To unlock a year, go to **Settings → Finished years**.
- **Before closing a window:** if you typed something that hasn't been saved, the app asks before closing.
- **If a save fails** (for example, the computer is out of space), a red window says so and offers **Back up now**. Change history older than 2 years is trimmed to make room.
- **One copy at a time:** opening the desktop app again brings the open window to the front. In a web browser, an older tab becomes read-only when the app is opened in a new tab.
- **Old backups:** restoring a backup from an older version keeps this computer's notes and change history, and keeps the official finished years locked.

---

## Helpful features

- **Notes on accounts:** point at an account on a report and click the small note button. Notes show as an amber **Note** tag. They are kept in backups but are not printed. A note on an account that was later removed stays on the **Notes** page, marked "(account removed)".
- **Correct an amount…** on a report fixes a saved amount after a review step.
- **Combined depreciation:** when an office sends one total for accumulated depreciation, it shows in red and that office is left out of the consolidated reports. Click **Break down into PPE accounts** to spread it over the right accounts.
- **Excel amounts saved as text** (such as `'1,234.56`, `1,234.56-` or `(1,234.56)`) are read as numbers. Amounts linked to another Excel file that was never opened show under **Things to check**.
- **Upload review:** amounts that differ from what is already saved are marked in violet, with the amount saved now in grey under each one ("was …", Region VI app). Saving replaces the saved amounts. Uploading the same file twice gives a warning first. Click a line to change it, or to leave it out of the upload.
- **While typing an amount:** a small box shows the amount with commas and in words. It also warns if the amount is 10 times bigger or smaller than last year.
- **Status Board:** **Copy list of offices not done** copies a list you can paste into a message.
- **Back and Forward:** **← Back** and **Forward →** at the top of the left menu go back to the page you were on and forward again, like a web browser. Alt + ← / Alt + → and a mouse's side buttons do the same (Region VI app).
- **Shortcuts:** press **?** to see them all. For example, Alt + 1 to 5 picks a statement and Ctrl + P prints.
- **New fiscal year:** open the **Fiscal year** picker and choose **+ Add FY …**.

**Both apps now work the same way.** Since RO app version 1.1.0, the RO app has every feature above. The only differences are wording ("fund" instead of "office"), its own funds and its own data.

---

## For developers

Requires [Node.js](https://nodejs.org/) 22 or newer.

| Command | What it does |
| --- | --- |
| `npm install` then `npm run dev` | Start the app at http://localhost:3000 |
| `npm run lint` | Check for TypeScript errors |
| `npm run build` | Build into `dist/` |
| `npm test` | Browser tests (build first; the first time, also run `npx playwright install chromium`) |
| `npm run desktop:start` | Open the app in an Electron window |
| `npm run desktop:win` / `desktop:mac` | Build installers into `desktop/release/` |
| Add `:funds` (e.g. `build:funds`) | The same commands for the RO app |

- **One code base, two apps:** `IS_FUNDS_APP` in `src/appVariant.ts` switches between them, for wording, funds, headings and data folders only. Both apps have the same features.
- **Installers:** run **Actions → Build Desktop Installers** on `main`. It takes about 15 minutes, and the tests must pass first.
- **Versions:** raise them in `desktop/package.json` with every release. `"version"` is the Region VI app and `"fundsVersion"` is the RO app. Raise the middle number for new features and the last number for fixes.
- **Starting data:** `data/starting-data.json` (RO app: `data/starting-data-funds.json`). See `data/README.md`.
- **App names:** installer files, install folders and data folders keep their old names, so updates install over the old copy and keep its data.
- **Downloads:** the project is private, so only signed-in GitHub users with access can download.
- **App icon:** replace `desktop/icons/deped-logo-source.png`, then run `python3 desktop/icons/make-icons.py` (needs `pillow`).

Built with React, TypeScript, Vite, Tailwind CSS, SheetJS and Electron. Open to-dos are in [TODO.md](TODO.md).
