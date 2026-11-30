# To-do and open decisions

Notes for picking up work in a later session. Newest first within each section.
Last updated: 2026-11-30.

## Waiting on you (decisions)

- [ ] **Remove accounts that aren't in the UACS chart?** Review them first with **Settings → Accounts List → Without UACS**. Known ones: "Bank Transaction Fees", "Bank Charges" (Financial Expenses) and "Depreciation - Office Equipment" (the chart has Office Equipment as 5050105002). Kept for now so saved amounts stay visible.
- [ ] **Lump-sum account 5010499014** (Settings → Accounts List → Income & Expenses, search 5010499014): "Filling" (like 007) or "Filing" (as in the chart image)? User can also fix it with Modify.

## Ready to do

- [ ] **IN PROGRESS — sub-accounts on upload (user chose "Both"):** step 1 done (uploads save CNA/PEI/PBB and semi-expendable items to their own sub-accounts; rows carry `subAccountOf`). Still to do: (2) Upload review: per parent, a choice to combine the sub-accounts back into the parent before saving. (3) Statements (Single Office Report, Consolidated; Detailed view): ▸/▾ to collapse a parent's sub-accounts into one line; printing follows the screen.
- [ ] **Test the installers on a real Windows PC and Mac:** app opens, DepEd icon looks right, Mac first-open steps match what macOS shows.
- [ ] **New version number:** change `"version"` in `desktop/package.json`, and the file names near the top of `src/components/HowToInstallView.tsx`.
- [ ] **GitHub Actions warning:** bump `actions/checkout`, `setup-node`, `upload-artifact` to versions that run on Node 24.
- [ ] **Windows build is slow (~11 min)**, mostly the Portable .exe. Drop it if nobody needs it.
- [ ] **Readability pass on the busy inner screens:** data entry tables, Settings tabs (wrap to two rows), many small "?" buttons.

## Known behaviour (not bugs, but worth knowing)

- **Assistance/Subsidy to (5021400000)** stays in the Transfers section, not under MOOE (decided 2026-11-30: keep for now).
- **Condensed statement notes** are one shared set for all offices and years. A note typed on the Single Office Report, Region VI Consolidated, the Live Preview side panel or the upload preview shows in all of them.
- Reference PDFs from AI Studio are in `docs/reference/`; they are not shipped with the app.
- In the Excel upload review, **Change Columns** re-reads the sheet and clears typed amounts and account picks. Set columns first, then fix amounts.
- **Capital Outlays (Budgetary Accounts) 5060000000–5060699000** were deliberately not added (not expenses; Budget vs. Actual keeps one "Capital Outlays" line).
- "Accumulated Depreciation-Reforestation Projects" stays although the chart doesn't list it (user's choice).

## Done recently (for context)

- Merged to main 2026-11-30: install guide in one place, editable upload amounts, due-from/due-to fix; installers rebuilt and published.
- Chart of accounts: Expenses 5010000000–5050499000 with UACS; Balance Sheet Biological Assets and Other PPE (other session).
- Desktop installers build on GitHub (lockfile fix), DepEd logo icon, plain download page, How to Install picture guide.
- Dark mode default; themes cut to four; README rewritten.
