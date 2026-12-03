# DepEd Region VI Financial Statement System

An app for encoding, checking, combining and printing the financial statements of **DepEd Regional Office VI** and its **Schools Division Offices**.

It works offline, and all data stays on your own computer.

---

## What you can do

| Task | Where in the app |
| --- | --- |
| Type in amounts, or upload an Excel file | **Encode & Upload Data** |
| View and print one office's statements | **Single Office Report** |
| See all offices added together | **Region VI Consolidated** |
| Compare offices side by side | **Compare Offices Table** |
| Manage offices, accounts and saved data | **Settings** (top right) |
| Put the app on a Windows computer (picture steps) | **How to Install** |
| Learn how to use the app (picture steps) | **About & User Guide** (bottom of the left menu) |

**Supported statements**

1. Balance Sheet (Statement of Financial Position)
2. Income & Expenses (Statement of Financial Performance)
3. Cash Flows (Statement of Cash Flows)
4. Net Assets / Equity (Statement of Changes in Net Assets/Equity)
5. Budget vs. Actual (Statement of Comparison of Budget and Actual Amounts)

Each statement can be shown as a **Detailed Report** or a **Condensed Summary**, printed, or exported to Excel.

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

- **Your data is saved in this browser or app on this computer only.** It is not uploaded anywhere. Use **Settings → Data Bank → Export Data Bank** regularly to keep a copy in Excel.
- **Uploaded an Excel file with a mistake?** The **things to check** box at the top lists each problem with one button to fix it. Before saving, open **Edit accounts & amounts** and click any account or amount to change it. Changed amounts turn yellow, and **Undo** puts back the Excel value. The balance check at the top updates as you type. If a total doesn't match, click **Show in Excel** to open your sheet beside the window (click **Hide** to fold it away).
- **Statement headings** are always made from the office and fiscal year you choose, so a wrong heading in an uploaded Excel file doesn't matter.
- **Notes on condensed statements:** click a light-blue box (✎) in the **Note** column of the condensed Balance Sheet or Income & Expenses and type, for example `6a`. The boxes don't show when printed.
- **Sub-accounts** (for example CNA, PEI and PBB under Other Bonuses and Allowances) are saved separately when your Excel file lists them. On the Detailed Income & Expenses statement, click **▾** next to the parent account to show them as one line, and **▸** to show them again.
- **Fiscal years** 2024 to 2026 are listed. To work on a new year, open the **Fiscal year** picker at the top and choose **+ Add FY 2027** (it always offers the next year).
- **Updates:** the desktop app checks the download page when it opens. If there is a newer version, the **Settings** button shows a dot, and **Settings → Download update** opens the download page. Install the new file over the old one; your saved data stays.
- **Light or dark:** the app opens in dark mode. Switch with **Light / Dark** at the bottom of the left menu.
- **Text too small?** Use the **Text Size** buttons (A- to A++) at the bottom of the left menu.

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
2. Each installer is uploaded straight to a hidden download page. When both the Windows and Mac files are there, the page goes public as the [latest download page](https://github.com/michaelalim/Revamped-version/releases/latest), and older pages from earlier builds are removed (version-tag pages are kept).
3. If a build fails, its hidden page is deleted and the previous installers stay up.

Each installer remembers which GitHub build made it, and the download page notes the newest build number in a hidden line, so the app can tell when an update is available.

To give a new installer a new version number, change `"version"` in `desktop/package.json` (for example `1.0.0` to `1.1.0`) before you start the build.

### Public download page (one-time setup)

This project is private, so its own Releases page only opens for people with access, and the app's update check can't read it. The installers are therefore published to a separate **public** project, `michaelalim/DepEd-RO6-Downloads`, that holds nothing but the installers. Until the steps below are done, installers keep going to this project's own Releases page.

1. **Create the public project.** Go to [github.com/new](https://github.com/new). Repository name: `DepEd-RO6-Downloads`. Choose **Public**. Tick **Add a README file**. Click **Create repository**.
2. **Make a key that can publish there.** Click your picture (top right) → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
   - Token name: `DepEd installers`. Expiration: 1 year (note the date; publishing stops when it expires).
   - Repository access: **Only select repositories** → `DepEd-RO6-Downloads`.
   - Permissions → Repository permissions → **Contents: Read and write**.
   - Click **Generate token** and copy it.
3. **Give the key to this project.** Open this project → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Name: `RELEASES_TOKEN`. Paste the key. Click **Add secret**.
4. Run a new build (**Actions → Build Desktop Installers → Run workflow**, or push a version tag). The installers then appear at github.com/michaelalim/DepEd-RO6-Downloads/releases, the app's **How to Install** page and update check point there, and the old private download page is removed.

When the key expires, make a new one (step 2) and replace the secret (step 3).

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
  context/       Light/dark mode, colour theme and text size
desktop/         Desktop app and installer settings
docs/reference/  Sample statement PDFs used as reference (not shipped with the app)
```

The full history of changes is in the Git commit log.

Open to-dos and decisions are listed in [TODO.md](TODO.md).
