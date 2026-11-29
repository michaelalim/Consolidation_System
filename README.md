# DepEd Region VI Financial Statement System

A client-side web application for encoding, importing, auditing, consolidating, exporting, and printing Philippine public sector (COA GAM) financial statements for **DepEd Regional Office No. VI** and its **Schools Division Offices (SDOs)** across fiscal years **2024–2099**.

---

## Supported Financial Statements

1. **Statement of Financial Position** (`Detailed` & `Condensed FS`)
2. **Statement of Financial Performance** (`Detailed` & `Condensed FS`)
3. **Statement of Cash Flows** (`Detailed` & `Condensed FS`)
4. **Statement of Changes in Net Assets/Equity**
5. **Statement of Comparison of Budget and Actual Amounts** (`BudgetComparisonEntryTable`, multi-column allotment/appropriation/actual/difference breakdown)

---

## Core Capabilities

- **Data Entry & Division Accounting (`DataEntryForm`, `BudgetComparisonEntryTable`)**
  - Encodes balances per office and fiscal year with contra-account deduction handling (`Accumulated Depreciation`, `Allowance for Impairment`) and staged top-entry drafting.
  - Automatic comparative chaining:
    - **Cash Flows**: `Cash and Cash Equivalents, January 1` pulls from prior period's `December 31` (editable for FY 2024 baseline), and `December 31` auto-computes from `January 1 + Increase/(Decrease) in Cash + FX Effects`.
    - **Net Assets/Equity**: Beginning balance chains from prior year ending equity (`Balance at End of Period`).
  - Explicit placement selector for dual-section items (`Other Gains` and `Miscellaneous Income`, defaulting to `Other Non-Operating Income` with an option for `Revenue`), plus per-year transfer controls for `Miscellaneous Income` (`Revenue` ↔ `Other Non-Operating Income`) directly in the Draft Financial Statement preview (`DraftStatementPreview`).
  - **Live Edit Statement Panel (`src/live_edit/`)**: Real-time docked or floating preview of the active statement synced with staged Data Entry edits before saving (closed by default; automatically matches the Data Entry form height when opened, with width/height/corner resize handles, sticky column headers, crisp typography, and automatic side-whitespace expansion on wide screens).

- **Smart Excel / XLSX Import (`ExcelPositionImportModal`, `excelImportPosition`)**
  - Auto-detects worksheets across all 5 statement types (including Budget vs. Actual, which defaults to Drafted Financial Statement preview with an **Add/Edit Line Items Here** workflow) and comparative year columns (`2024–2099`).
  - **Division Header Auto-Classification**: Identifies the uploading office from worksheet headers (`Regional Office VI`, `Schools Division of Iloilo` vs. `Division of Iloilo City`, `Roxas`, `Capiz`, `Antique`, `Aklan`, `Guimaras`, `Passi City`) using typo-tolerant matching (`Iloilo Cty`, `Iloil`, `Roxas City`, etc.) and presents a subtle confirmation banner when the detected division differs from the active office.
  - Fuzzy & context-aware COA account matching with persistent user aliases, section/group disambiguation (including clipped multi-line PDF-to-Excel labels), and automatic exclusion of hierarchy subtotals/summary rows (`Total ...`, `Net Value`, `Cash Provided by ...`, dated `Cash and Cash Equivalents`).
  - Dedicated **Duplicates** review workflow with an anti-wobble searchable account selector (`SearchableLineItemSelect`) that keeps rows visible during active reclassification.
  - **Umbrella Auto-Aggregation**: Detects management recording mismatches and prevents double-counting for:
    - `Semi-Expendable Furniture, Fixtures and Books Expenses`
    - `Semi-Expendable Machinery and Equipment Expenses`
    - `Other Bonuses and Allowances`
    - `Depreciation` groups (`Buildings and Other Structures`, `Machinery and Equipment`, `Transportation Equipment`, `Furniture, Fixtures and Books`) & `Aggregated Accumulated Depreciation`
  - Persists aggregation breakdowns with screen-only notices (`print:hidden`) across Data Entry, Draft FS, and Financial Statements without affecting printed reports.
  - **Draft Financial Statement (`DraftStatementPreview`)**: Displays father-account subtotals, audit flag markers, per-year Miscellaneous Income reassignment, and inline editable Condensed Notes alongside imported values before committing to storage.

- **Reporting, Export, Consolidation & Cross-Statement Audit**
  - **Financial Statements (`DivisionalFSView`)**: Print-ready per-division comparative statements with `Detailed` / `Condensed` toggle (including **Annex AA** Condensed Performance and **Annex CC** Condensed Cash Flows derived directly from Detailed line items), inline editable `Note`/`Notes` cells across Condensed Position, Condensed Performance, and SCBAA, and Excel workbook export (`ExportExcelMenu`, `statementExcelBuilder`).
  - **Consolidated FS (`ConsolidatedFSView`)**: Aggregates all active divisions into comparative regional financial statements with `Detailed` / `Condensed` support (including Annex AA Performance and Annex CC Cash Flows), inline editable `Note`/`Notes` cells, and single-statement or full-workbook Excel/CSV export.
  - **Division Matrix (`ConsolidatedMatrixView`)**: Side-by-side matrix across Regional Office VI and all SDOs with Excel export (`excelExport`).
  - **6 Cross-Statement Audit Checks (`auditChecks`, `AccountingAuditDrawer`, `AccountingBalanceCheck`)**:
    1. `Accumulated Surplus/(Deficit)` (SFP) vs. `Balance at End of Period` (SCNAE)
    2. `Cash and Cash Equivalents` (SFP) vs. `Cash and Cash Equivalents, December 31` (SCF)
    3. `Total Net Assets/Equity` (SFP) vs. `Assets less Liabilities` (SFP)
    4. `Surplus/(Deficit) for the Period` (Performance) vs. SCNAE Surplus/(Deficit)
    5. Beginning Net Assets/Equity (SCNAE) vs. Prior Year Ending Balance
    6. `Cash and Cash Equivalents, January 1` (SCF) vs. Prior Year Ending Cash
  - **Options (`OptionsView`)**: Data Bank (`DataBankView`), Office/Division Management (`DivisionManager` for `Regional Office VI`, `Iloilo`, `Iloilo City`, `Passi City`, `Guimaras`, `Antique`, `Aklan`, `Capiz`, `Roxas`, plus custom offices), Custom COA Line Items (`LineItemManager`), Cross-Division/Year Data Transfer (`TransferDivisionPanel`), Clear All Saved Data reset, and Display/Theme Settings (`civic-ledger`, `midnight-magenta`, `oxford-coral`, Light/Dark/System mode, contrast accent, and text scaling).
  - **Install Desktop App & Offline PWA (`PWAInstallButton`, `desktop/`)**: Sidebar installer with visual, step-by-step picture instructions for **Windows PC** (Chrome/Edge), **MacBook / Mac** (Safari *Add to Dock…* & Chrome), **iPad / iPhone**, and **ZIP Folder** conversion into standalone `.exe` / `.app` packages, plus an automatic `OfflineIndicator` banner.

---

## Tech Stack & Project Structure

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion (`motion`), SheetJS (`xlsx`)
- **Desktop / Offline**: Vite PWA (`vite-plugin-pwa`) + Electron packager (`desktop/`) using a persistent `app://` protocol
- **Storage**: Browser `localStorage` & `sessionStorage` (`deped_ro6_*` versioned keys with automatic schema migrations)

```text
src/
├── App.tsx                     # Root state, localStorage persistence & schema migrations
├── context/ThemeContext.tsx    # Light/dark theme tokens, color palettes, text scale & layout sizing
├── types/                      # Core financial statement & theme TypeScript types
├── data/                       # Default divisions, COA line items (all 5 statements), & benchmark data
├── utils/                      # Statement calculations, audit checks, Excel parser/exporter, formatters
├── live_edit/                  # Docked/floating real-time statement preview during data entry
└── components/                 # Data Entry, Excel Import, Draft FS, Divisional/Consolidated/Matrix views, Options, PWAInstallButton
desktop/
├── main.cjs                    # Electron entry serving dist/ via persistent app:// protocol
└── package.json                # Electron Builder config for Windows (.exe) & macOS (.app / .zip)
```

---

## How to Download from GitHub & Run Locally (Primary)

### Prerequisites
- **Node.js 22+** and `npm` (download from [nodejs.org](https://nodejs.org/))

### Step-by-Step Setup
1. **Download from GitHub**:
   - Click **Code → Download ZIP** on GitHub and unzip the folder, **or** clone via Git:
     ```bash
     git clone https://github.com/michaelalim/Revamped-version.git
     cd Revamped-version
     ```
2. **Open a Terminal Inside the Folder**:
   - **Windows**: Open the unzipped folder, click the top address bar, type `cmd`, and press **Enter**.
   - **macOS**: Right-click the unzipped folder → **Services → New Terminal at Folder** (or `cd` into it in Terminal).
3. **Install Dependencies & Start the App**:
   ```bash
   npm install
   npm run dev
   ```
   Then open **`http://localhost:3000`** in Chrome, Edge, or Safari *(use `localhost:3000` rather than the `10.x`/`192.168.x` Network IP if you want Chrome's **Install** icon; or in Chrome click `⋮ → Cast, save, and share → Create shortcut…` and tick **Open as window**)*.
   *(Or run `npm run desktop:start` to build and launch directly inside a desktop window.)*
4. **Create a Desktop Application Icon (No Batch Window)**:
   - **Fastest (0 MB extra download):** Creates a clickable Desktop shortcut (Windows `.lnk` + hidden server / macOS `.app`) that opens in a standalone app window:
     ```bash
     npm run desktop:app
     ```
   - **Full Standalone Electron Installer (`.exe` / `.app` into `desktop/release/`):**
     ```bash
     npm run desktop:start   # Build and open locally in Electron
     npm run desktop:win     # Package Windows portable .exe & installer into desktop/release/
     npm run desktop:mac     # Package macOS .app bundle & zip into desktop/release/
     ```
     *Note: If `electron` hits `ECONNRESET` or `EPERM` while downloading from GitHub on Windows, delete `desktop\node_modules` (`rmdir /s /q desktop\node_modules`), set a mirror (`set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`), and re-run—or use `npm run desktop:app` instead.*
5. **Type-check & Build Web Bundle**:
   ```bash
   npm run lint
   npm run build
   ```
6. **Optional Environment Configuration**: see `.env.example` (`GEMINI_API_KEY=` if integrating server-side `@google/genai` features).

> **Alternative (Browser Install):** When the app is open in Chrome, Edge, or Safari, click **Install Desktop App** in the bottom-left sidebar for visual steps to create an offline desktop shortcut without compiling.

---

## Changelog / Migration Notes

- Normalized package management from Bun (`bun.lock` removed) to `npm` for Node.js 22 compatibility.
- Verified Vite dev server configuration on `0.0.0.0:3000` (`allowedHosts: true`, HMR configurable via `DISABLE_HMR`).
- Added `.env.example` documenting `GEMINI_API_KEY` and `DISABLE_HMR`.
- Created and updated root `README.md` to reflect all 5 supported financial statements, Live Edit preview, 6 cross-statement audit checks, Excel export/import workflows, display themes, and npm runtime setup.
- Updated **Live Statement Preview** (`LiveEditStatementPanel`): closed by default, added docked height and bottom-left corner resize handles with a smaller default height (`360px`), improved readability (crisper `Public Sans` + monospace tabular figures, `13px` default font, sticky column headers), and automatically expanded panel width into extra side whitespace when widening the screen.
- Removed all pre-seeded default financial data (`benchmarkData.ts` set to `{}`), removed the legacy Iloilo 2024 auto-transfer, added a one-time purge for previously cached default balances, and updated the Options reset action to **Clear All Saved Data**.
- Improved zoom and container-width alignment across Data Entry (`DataEntryForm`, `BudgetComparisonEntryTable`), Report Switcher (`StatementSwitcherBar`), Key Figures (`WorkspaceOverviewStrip`), Statement toolbars (`DivisionalFSView`, `ConsolidatedFSView`, `ConsolidatedMatrixView`, `DraftStatementPreview`), and Options views (`TopContextBar`, `DataBankView`, `LineItemManager`, `OptionsView`) so headers, icons, and grids wrap cleanly without vertical title crushing or uneven 2-column padding.
- Fixed Statement of Cash Flows Excel upload (`excelImportPosition`, `ExcelPositionImportModal`): prioritized visible worksheet columns over hidden fund-cluster/helper columns during column & label detection, fixed `Cash Inflows` / `Cash Outflows` section context switching in `detectSummaryRowKind`, hardened numeric/continuation-row parsing, and preserved `Other adjustments - Inflow` / `Other adjustments - Outflow` (including when followed by custom breakdown rows).
- Preserved Excel hidden-column and merged-header metadata on file upload (`XLSX.read(..., { cellStyles: true })` in `DataEntryForm`), resolved merged column group headers (`All Funds`, `Total`) across both comparative years, and streamlined the Excel importer column settings (`Adjust Excel Rows & Year Columns`) to default to 2 clean Fiscal Year ↔ Excel Column mapping cards (one for Year, one for the Excel column).
- Removed the redundant `WorkspaceOverviewStrip` summary bar (covered by Cross-Statement Audit Checks), replaced the `RO6` badge with the official Department of Education seal (`public/deped-logo.svg`) in the navigation header, and updated footer ownership attribution to **Commission on Audit (COA)**.
- Refined the UI across the workspace: streamlined the left navigation rail (`SidebarNav` at `256px` without nested icon boxes), joined Office & Fiscal Year steppers into unified segmented controls (`TopContextBar`), flattened the 5-report switcher (`StatementSwitcherBar`) and Quick Add station (`DataEntryForm`) to eliminate nested card boxes and badge clutter, and standardized toolbar heights and subtle elevation across report views and the Audit Checks drawer.
- Added **per-year Miscellaneous Income transfer** controls (`Revenue` ↔ `Other Non-Operating Income`) directly in Draft Financial Statements (`DraftStatementPreview` & `ExcelPositionImportModal`), and defaulted SCBAA Excel uploads to the Drafted Financial Statement view with an **Add/Edit Line Items Here** workflow.
- Set the **Live Statement Preview** closed by default and synchronized its open height dynamically with the Data Entry form on the left.
- Added **Excel Division Header Auto-Classification** (`detectDivisionFromSheet` in `excelImportPosition.ts`) distinguishing `Regional Office VI`, `Iloilo`, `Iloilo City`, `Roxas`, `Capiz`, `Antique`, `Aklan`, `Guimaras`, and `Passi City` with typo-tolerant fuzzy matching and a subtle confirmation banner in `ExcelPositionImportModal` when the uploaded workbook belongs to a different division.
- Implemented **Annex AA Condensed Statement of Financial Performance** (`src/utils/condensedPerformance.ts`) and **Annex CC Condensed Statement of Cash Flows** (`src/utils/condensedCashFlows.ts`) across Divisional, Consolidated, Draft Preview, Live Edit, and A4 Excel exports, deriving all figures directly from Detailed statements.
- Made `Note` and `Notes` columns visibly editable directly on the Financial Statement views (`DivisionalFSView`, `ConsolidatedFSView`, and `DraftStatementPreview`) for Condensed Financial Position, Condensed Financial Performance, and SCBAA (with clean print styling that hides input borders on A4 output).
- Standardized Excel export filenames (`statementExcelBuilder.ts`): Consolidated exports use `SFPosition-condensed`, `SFPosition-detailed`, `SFPerformance-condensed`, `SFPerformance-detailed`, `SCF-condensed`, `SCF-detailed`, `SCNAE`, and `SCBAA` (`.xlsx`), while Divisional exports prefix each with the division initial (`RO`, `ILO`, `ILOCT`, `PAS`, `AKL`, `ATQ`, `CPZ`, `RXS`, `GUIM`, e.g., `RO-SFPosition-detailed.xlsx`).
- Streamlined the Excel import workspace (`ExcelPositionImportModal`, `DraftStatementPreview`, `excelImportPosition`): correlated sheet/column details beside a **"Change Columns"** button featuring a Microsoft Excel-style preview of the uploaded sheet, collapsed healthy Cash Flow/Performance/Net Assets audit checks to match Position, calmed flagged audit banners, and made `Review Line Items` stay on the Draft Financial Statement, scroll to the flagged row, and show the uploaded sheet in a Microsoft Excel view scrolled directly to the differing cell.
- Added **About & User Guide** (`AboutView.tsx`) accessible below **Text Size** in the left sidebar (`SidebarNav`), presenting the project background, step-by-step instructions, non-redundant workflow tips & tricks, and a persistent Feedback & Notes log with direct Gmail submission (`gmailFeedback.ts`) to `alim.michaeljasonp@gmail.com`, clipboard copy, and `.txt` export.
- Upgraded **COA Line Items** (`LineItemManager.tsx`, `hierarchyMeta.ts`) into an indented 4-level hierarchy tree (Classification → Account Group → Sub-Group → Line Item) where every account level supports inline UACS assignment and title editing via `Modify`.
- Wired **Install Desktop App** (`PWAInstallButton.tsx`) and `OfflineIndicator` into `SidebarNav.tsx` and `App.tsx` with a visual, Grade 7-friendly picture guide (Windows Chrome/Edge, macOS Safari/Chrome, iPad/iPhone, and ZIP-to-`.exe`/`.app` instructions plus a 4-step app usage cheat sheet), updated `desktop/main.cjs` to serve `dist/` over a persistent `app://deped-ro6.local/` custom protocol, and added `desktop:start`, `desktop:win`, and `desktop:mac` scripts in root `package.json`.
- Added **Download & Run App** (`OptionsView.tsx`) in Settings as the primary GitHub download & local run guide (with one-click copyable commands for `git clone`, `npm install && npm run dev`, `npm run desktop:win`, and `npm run desktop:mac`), alongside the updated `README.md` GitHub setup instructions.

