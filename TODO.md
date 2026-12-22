# To-do and open decisions

Notes for picking up work in a later session. Newest first within each section.
Last updated: 2026-12-21.

## Waiting on you (decisions)

- [ ] **Status Board defaults to confirm:** now a tab of Check & Compare (with Compare offices and Year to year); "Done" = saved and its cross-statement checks match; locked year shows a "Final" badge; printable. Change if the user prefers otherwise.

- [ ] **Remove accounts that aren't in the UACS chart?** Review them first with **Settings → Accounts List → Without UACS**. Known ones: "Bank Transaction Fees", "Bank Charges" (Financial Expenses) and "Depreciation - Office Equipment" (the chart has Office Equipment as 5050105002). Kept for now so saved amounts stay visible.
- [ ] **Lump-sum account 5010499014** (Settings → Accounts List → Income & Expenses, search 5010499014): "Filling" (like 007) or "Filing" (as in the chart image)? User can also fix it with Modify.

## Ready to do

- [x] **"(With Comparative Figures of 2024)" heading line (Region VI app, 2026-12-22):** last line of the heading on every statement that shows the earlier year (Balance Sheet, Income & Expenses, Cash Flows, Net Assets/Equity), on screen, in print and in Excel. Not on Budget vs. Actual (no earlier-year column) or when the earlier year is hidden.
- [x] **Top bar scales with the window (Region VI app, 2026-12-22):** spacing, then text (never below about 13px, still following A-/A/A+/A++) get a little smaller as the window narrows, so the bar stays on one row from about 1280px wide; on narrower windows "Saved · Backup due" shortens to "Saved" beside the orange "Back up now".
- [x] **Design round 2 (Region VI app, 2026-12-21):** statement page about A4 wide and centred; soft off-white page in Dark mode (printouts stay white); one-line statement tabs (official name shows when pointing); one soft-blue style for page icons; thick outline on whatever the keyboard is on. Also: one-line page heading (page title with office and year beside it); one-row top bar (no small labels above the boxes, "N checks passed", Settings as an icon); a slim one-line Balance Check when the statement balances (the full box stays when it does not); plain Excel buttons with a green icon; a compact empty page card ("Upload the first office's statement").

- [x] **Upload review (Region VI app, 2026-12-21):** under each violet-marked amount, the amount saved now shows in grey ("was …"); the note says saving replaces them.


- [x] **Calmer look (Region VI app, 2026-12-21):** one-font page titles, DepEd blue for every selected item, flat cards with one soft shadow, the same corners everywhere, quiet Settings button, readable "Locked" label, amounts in the normal font, cleaner Check & Compare table, labels in normal capitals, smaller footer. All in the last section of `src/index.css` plus small `!IS_FUNDS_APP` switches. Bring to the RO app when asked.

- [x] **Back / forward buttons** (Region VI app, 2026-12-21): ← Back / Forward → at the top of the left menu, Alt + ← / →, mouse side buttons. They track the left-menu page and the statement shown; office and year have their own arrows.
- [ ] **Bring the 2026-12-21 bug fixes to the RO app when asked:** black-and-white print, print tips, other-tab notice, red save-failed window and history trimming, old-backup restore, notes on removed accounts, Excel text amounts and linked formulas. (One desktop copy and the 5-second close already apply to both apps.)
- [ ] **Printed column labels:** remove "ACCOUNT TITLE" / "CASH FLOW ACTIVITY" from the top of every printed page? Waiting on the user.

- [x] **RO Consolidation App brought up to date (RO 1.1.0, 2026-12-21):** it now has every Region VI feature (simpler layout, notes, Check & Compare, backup in the Saved badge, amount checks, close-without-saving, and the rest). Easy view is removed there too.
- [ ] **User guide pictures:** retake the pictures in Help & User Guide (both apps) so they show the new left menu (Check & Compare, Notes) instead of the old one.
- [ ] **User Guide pictures** still show the old app name, the removed Easy view tick box, the old 9-item left menu and the "Edit accounts & amounts" switch in the upload review; retake them when convenient.

- [ ] **Regional Office (RO) Consolidation App:** check with the user: fund headings read "Regular Fund", "Provident Fund", "RELC Fund", "Trust Fund" on the line where "All Funds" goes (an added fund is shown with "Fund" after its name unless it already says Fund). The consolidated report uses the Regional Office heading with "All Funds" (no "Consolidated"). Excel uploads pick the fund from a fund name in the file's heading, sheet tab or file name. In the Fund Statements User Guide, pictures 1, 2, 6, 8, 9 and 10 come from the Regional Office (RO) Consolidation App; pictures 3, 4, 5 and 7 still show the Region VI app.
- [ ] **Test the RO Consolidation App installers** on Windows and Mac: installs beside the Region VI app, keeps its own data, backups go to Documents → DepEd Fund Statements Backups.

- [ ] **Update notice for the desktop app:** to switch it on, create the public updates project and the `UPDATES_REPO` variable + `UPDATES_TOKEN` secret (steps in README → Who can download). Until then the app can't see new versions because this project is private.
- [ ] **Account list in its own file (not done):** the 400 KB account list is needed the moment the app starts, so splitting it out would not make the app open faster. Revisit only if start-up feels slow.

- [x] **Official data:** committed as `data/starting-data.json` (backup of 2026-12-20: FY 2024 and FY 2025, all nine offices, 12 notes; FY 2024 and FY 2025 locked). Replace it the same way when a newer official backup is ready.
- [ ] **Test the installers on a real Windows PC and Mac:** app opens, DepEd icon looks right, Mac first-open steps match what macOS shows.
- [ ] **New version number:** change `"version"` in `desktop/package.json`, and the file names near the top of `src/components/HowToInstallView.tsx`.
- [ ] **Windows build is slow (~11 min)**, mostly the Portable .exe. Drop it if nobody needs it.
- [ ] **Readability pass on the data entry tables** (Settings tabs and the "?" help buttons are done).

## Known behaviour (not bugs, but worth knowing)

- **UACS codes:** on screen they show after the account name (small grey text); the Excel export still puts the code before the name. Change Excel too if the user asks.
- **Edit balances (Net Assets / Equity):** for FY 2025 and later, the Balance at January 1 is last year's closing balance, so a fix either corrects the FY 2024 opening balance or is recorded under Prior period errors.

- **Assistance/Subsidy to (5021400000)** stays in the Transfers section, not under MOOE (decided 2026-11-30: keep for now).
- **Condensed statement notes** are one shared set for all offices and years. A note typed on the Single Office Report, Region VI Consolidated or the upload preview shows in all of them.
- Reference PDFs from AI Studio are in `docs/reference/`; they are not shipped with the app.
- In the Excel upload review, **Change Columns** re-reads the sheet and clears typed amounts and account picks. Set columns first, then fix amounts.
- **Capital Outlays (Budgetary Accounts) 5060000000–5060699000** were deliberately not added (not expenses; Budget vs. Actual keeps one "Capital Outlays" line).
- "Accumulated Depreciation-Reforestation Projects" is kept; its UACS is 1060202100 (given by the user 2026-11-30).

## Done recently (for context)

- 2026-12-19 (branch, not yet merged): backup reminder + desktop automatic backups (Documents/DepEd FS Backups), balance warning before print/export, linked condensed Cash Flows sheet, tighter Excel row heights (word-wrap estimate), Undo bar, desktop update notice (needs the public updates project), firebase and old Live Preview code removed, browser tests (`npm test`) run before every installer build and on pull requests.
- 2026-12-19 (branch, not yet merged): Excel export includes the linked condensed sheet (formulas); Print all statements adds the condensed versions (8 pages); blank rows between blocks on the Excel Income & Expenses and Cash Flows; compact SCBAA sheet. The SCBAA on-screen heading already matched the others, so only the Excel sheet changed.
- 2026-12-10: blue formal design with layered depth (formal page heading, letter-spaced labels, raised buttons) went to production with on-demand installer builds; the colour palette now applies to every theme choice in Settings.
- About & User Guide moved to the bottom of the left menu (Install Desktop App button removed) and rebuilt as picture steps with real screenshots in `public/user-guide/`. Retake them if those screens change a lot.
- Statement headings follow the DepEd pattern everywhere (Single Office Report, Consolidated, Excel export, upload preview, Live Preview); the upload preview ignores the file's own heading.
- Fiscal years now 2024–2026 by default; "+ Add FY …" in the Fiscal year picker adds the next year (remembered; years with saved amounts always stay listed).
- Sub-accounts: uploads save CNA/PEI/PBB and semi-expendable items to their own accounts; upload review can combine them; statements (Detailed Income & Expenses, Single Office Report and Consolidated) collapse them with ▸/▾. Notes shared everywhere; Without UACS filter; unused files removed.
- Merged to main 2026-11-30: install guide in one place, editable upload amounts, due-from/due-to fix; installers rebuilt and published.
- Chart of accounts: Expenses 5010000000–5050499000 with UACS; Balance Sheet Biological Assets and Other PPE (other session).
- Desktop installers build on GitHub (lockfile fix), DepEd logo icon, plain download page, How to Install picture guide.
- Dark mode default; themes cut to four; README rewritten.
