# To-do and open decisions

Notes for picking up work in a later session. Newest first within each section.
Last updated: 2026-11-30.

## Waiting on you (decisions)

- [ ] **Remove three accounts that aren't in the UACS chart?** "Bank Transaction Fees" and "Bank Charges" (Financial Expenses) and "Depreciation - Office Equipment" (Non-Cash; the chart has Office Equipment as 5050105002 under Machinery and Equipment). Kept for now, without UACS, so saved amounts stay visible.
- [ ] **Assistance/Subsidy to (5021400000):** kept in the Transfers section ("Less: Financial Assistance/Subsidy to…") instead of under MOOE, so statement layout and totals don't change. Move under MOOE?
- [ ] **Excel upload roll-ups:** CNA, PEI and PBB rows are still added into "Other Bonuses and Allowances"; semi-expendable equipment/furniture/books rows into their parent. Their own accounts now exist — fill them individually instead?
- [ ] **Lump-sum account 5010499014:** saved as "Filling of Positions" to match 007; the source image says "Filing". Confirm.
- [ ] **Condensed statement notes** are shared by every office and year. Make them per office and/or per year?

## Ready to do

- [ ] **Merge the `claude/amazing-bell-gdwish` pull request** (install guide in one place, install box no longer hidden, editable upload amounts, due-from/due-to fix). Installers rebuild automatically after merging (~15 min).
- [ ] **Test the installers on a real Windows PC and Mac:** app opens, DepEd icon looks right, Mac first-open steps match what macOS shows.
- [ ] **New version number:** change `"version"` in `desktop/package.json`, and the file names near the top of `src/components/HowToInstallView.tsx`.
- [ ] **Remove unused dependencies** (`express`, `dotenv`, `@types/express`, `autoprefixer`). `bun.lock` is stale; `package-lock.json` is the one CI uses.
- [ ] **Remove `src/components/WorkspaceOverviewStrip.tsx`** — not used anywhere.
- [ ] **GitHub Actions warning:** bump `actions/checkout`, `setup-node`, `upload-artifact` to versions that run on Node 24.
- [ ] **Windows build is slow (~11 min)**, mostly the Portable .exe. Drop it if nobody needs it.
- [ ] **Readability pass on the busy inner screens:** data entry tables, Settings tabs (wrap to two rows), many small "?" buttons.

## Known behaviour (not bugs, but worth knowing)

- In the Excel upload review, **Change Columns** re-reads the sheet and clears typed amounts and account picks. Set columns first, then fix amounts.
- **Capital Outlays (Budgetary Accounts) 5060000000–5060699000** were deliberately not added (not expenses; Budget vs. Actual keeps one "Capital Outlays" line).
- "Accumulated Depreciation-Reforestation Projects" stays although the chart doesn't list it (user's choice).

## Done recently (for context)

- Chart of accounts: Expenses 5010000000–5050499000 with UACS; Balance Sheet Biological Assets and Other PPE (other session).
- Desktop installers build on GitHub (lockfile fix), DepEd logo icon, plain download page, How to Install picture guide.
- Dark mode default; themes cut to four; README rewritten.
