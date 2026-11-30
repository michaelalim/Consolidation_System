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
| Manage offices, accounts and saved data | **Settings** |
| Learn how to use the app | **About & User Guide** |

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

1. Go to the [latest release](https://github.com/michaelalim/Revamped-version/releases/latest).
2. Download the file for your computer:
   - **Windows:** the file ending in `Setup-1.0.0.exe`. Double-click it and follow the steps.
   - **Mac:** the file ending in `.dmg`. Open it and drag the app into **Applications**.

> **If Windows says "Windows protected your PC":** click **More info**, then **Run anyway**.
> This warning appears because the installer is not commercially signed.
>
> **If your laptop blocks the installer completely**, open the app in Google Chrome or Microsoft Edge instead.
> Then click **Install Desktop App** at the bottom of the left menu.

### Option 2: Install from your web browser

While the app is open in Chrome, Edge or Safari, click **Install Desktop App** at the bottom of the left menu. It shows picture-by-picture steps for Windows, Mac, iPad and iPhone.

---

## Good to know

- **Your data is saved in this browser or app on this computer only.** It is not uploaded anywhere. Use **Settings → Data Bank → Export Data Bank** regularly to keep a copy in Excel.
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

Pushing to `main` also builds the Windows and Mac installers automatically on GitHub (see `.github/workflows/build-desktop.yml`).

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
```

The full history of changes is in the Git commit log.
