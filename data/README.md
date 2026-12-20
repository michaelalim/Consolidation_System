# Official data

Put the team's official backup here as **`starting-data.json`**, then rebuild the installers.

- **New installs** (a computer that has never used the app) start with this data.
- **Every copy** of the app, new or old, picks up the **remembered Excel matches** in this file
  ("Remember … for future uploads"). They are added to each computer's own matches; a computer's
  own choice for the same line wins.
- Computers that already have data are **not** overwritten. To bring the official amounts in, use
  **Settings → Your data → Load official data**, then tick the offices to add (or replace everything).

## Updating it

1. In the app: **Settings → Your data → Back up data**.
2. Replace `starting-data.json` in this folder with that file (keep the name `starting-data.json`).
   On GitHub: open this folder → **Add file → Upload files** → **Commit changes**.
3. Rebuild the installers (**Actions → Build Desktop Installers → Run workflow**).

Anyone who gets the installer also gets this data, so only put data here that every user may see.

**Regional Office (RO) Consolidation App:** its official starting data goes in `data/starting-data-funds.json` (a backup made in the Regional Office (RO) Consolidation App). The two apps never read each other's file.
