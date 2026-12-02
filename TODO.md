# To-do and open decisions

Notes for picking up work in a later session. Newest first within each section.
Last updated: 2026-11-30.

## Waiting on you (decisions)

- [ ] **Remove accounts that aren't in the UACS chart?** Review them first with **Settings → Accounts List → Without UACS**. Known ones: "Bank Transaction Fees", "Bank Charges" (Financial Expenses) and "Depreciation - Office Equipment" (the chart has Office Equipment as 5050105002). Kept for now so saved amounts stay visible.
- [ ] **Lump-sum account 5010499014** (Settings → Accounts List → Income & Expenses, search 5010499014): "Filling" (like 007) or "Filing" (as in the chart image)? User can also fix it with Modify.

## Ready to do

- [ ] **Public download project:** user creates `michaelalim/DepEd-RO6-Downloads` and the `RELEASES_TOKEN` secret (README → Public download page). Then rebuild; afterwards switch README download links and the How-to-Install pictures (`scripts/make-install-guide-pictures.py`) to the new address. The token expires (1 year): renew it.
- [ ] **Test the installers on a real Windows PC and Mac:** app opens, DepEd icon looks right, Mac first-open steps match what macOS shows.
- [ ] **New version number:** change `"version"` in `desktop/package.json`, and the file names near the top of `src/components/HowToInstallView.tsx`.
- [ ] **GitHub Actions:** checkout, setup-node, upload/download-artifact are on current versions; `softprops/action-gh-release` is still v2 (latest v3). Update it only with a way to test, because the workflow deletes the old download page just before publishing.
- [ ] **Windows build is slow (~11 min)**, mostly the Portable .exe. Drop it if nobody needs it.
- [ ] **Readability pass on the data entry tables** (Settings tabs and the "?" help buttons are done).

## Known behaviour (not bugs, but worth knowing)

- **Assistance/Subsidy to (5021400000)** stays in the Transfers section, not under MOOE (decided 2026-11-30: keep for now).
- **Condensed statement notes** are one shared set for all offices and years. A note typed on the Single Office Report, Region VI Consolidated, the Live Preview side panel or the upload preview shows in all of them.
- Reference PDFs from AI Studio are in `docs/reference/`; they are not shipped with the app.
- In the Excel upload review, **Change Columns** re-reads the sheet and clears typed amounts and account picks. Set columns first, then fix amounts.
- **Capital Outlays (Budgetary Accounts) 5060000000–5060699000** were deliberately not added (not expenses; Budget vs. Actual keeps one "Capital Outlays" line).
- "Accumulated Depreciation-Reforestation Projects" is kept; its UACS is 1060202100 (given by the user 2026-11-30).

## Done recently (for context)

- About & User Guide moved to the bottom of the left menu (Install Desktop App button removed) and rebuilt as picture steps with real screenshots in `public/user-guide/`. Retake them if those screens change a lot.
- Statement headings follow the DepEd pattern everywhere (Single Office Report, Consolidated, Excel export, upload preview, Live Preview); the upload preview ignores the file's own heading.
- Fiscal years now 2024–2026 by default; "+ Add FY …" in the Fiscal year picker adds the next year (remembered; years with saved amounts always stay listed).
- Sub-accounts: uploads save CNA/PEI/PBB and semi-expendable items to their own accounts; upload review can combine them; statements (Detailed Income & Expenses, Single Office Report and Consolidated) collapse them with ▸/▾. Notes shared everywhere; Without UACS filter; unused files removed.
- Merged to main 2026-11-30: install guide in one place, editable upload amounts, due-from/due-to fix; installers rebuilt and published.
- Chart of accounts: Expenses 5010000000–5050499000 with UACS; Balance Sheet Biological Assets and Other PPE (other session).
- Desktop installers build on GitHub (lockfile fix), DepEd logo icon, plain download page, How to Install picture guide.
- Dark mode default; themes cut to four; README rewritten.
