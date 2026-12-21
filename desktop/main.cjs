const { app, BrowserWindow, protocol, net, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

// Which app this is: the Region VI app (default) or the Regional Office funds app. The funds
// installer sets "appVariant": "funds" in its package.json; locally, DEPED_APP_VARIANT=funds.
let packageVariant = '';
try {
  packageVariant = require('./package.json').appVariant || '';
} catch {
  // no package.json next to this file
}
const IS_FUNDS = (process.env.DEPED_APP_VARIANT || packageVariant) === 'funds';
const APP = IS_FUNDS
  ? {
      name: 'DepEd Regional Office VI Fund Statements',
      title: 'DepEd Regional Office (RO) Consolidation App',
      host: 'deped-ro6-funds.local',
      backupFolder: 'DepEd Fund Statements Backups',
      backupPrefix: 'DepEd-Funds-backup-',
      localDist: 'dist-funds',
    }
  : {
      name: 'DepEd Region VI Financial Statements',
      title: 'DepEd Regional Consolidation App',
      host: 'deped-ro6.local',
      backupFolder: 'DepEd FS Backups',
      backupPrefix: 'DepEd-FS-backup-',
      localDist: 'dist',
    };

function resolveDistDir() {
  const packagedDist = path.join(__dirname, 'dist');
  const localDist = path.join(__dirname, '..', APP.localDist);
  return fs.existsSync(path.join(packagedDist, 'index.html')) ? packagedDist : localDist;
}

function resolveIconPath() {
  // DepEd logo app icon (desktop/icons, built by make-icons.py). Windows shows the .ico best.
  const name = process.platform === 'win32' ? 'icon.ico' : 'icon.png';
  return path.join(__dirname, IS_FUNDS ? 'icons-funds' : 'icons', name);
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: APP.title,
    icon: resolveIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // Tell the page when a download (Excel export, backup) is saved, and where.
  win.webContents.session.on('will-download', (_event, item) => {
    // "Back up data" files go straight into the chosen backup folder, when one was chosen
    const custom = customBackupFolder();
    if (custom && /^deped(-funds)?-backup-.*\.json$/.test(item.getFilename())) {
      try {
        fs.mkdirSync(custom, { recursive: true });
        item.setSavePath(path.join(custom, item.getFilename()));
      } catch {
        // folder not reachable (a removed USB stick): the usual place is used
      }
    }
    item.once('done', (_e, state) => {
      const savePath = item.getSavePath();
      if (state === 'completed' && savePath) downloadedFiles.add(savePath);
      if (!win.isDestroyed()) {
        win.webContents.send('download-done', {
          name: path.basename(savePath || item.getFilename()),
          path: savePath || '',
          folder: savePath ? path.dirname(savePath) : '',
          state,
        });
      }
    });
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`app://${APP.host}`)) {
      event.preventDefault();
      if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
        shell.openExternal(url);
      }
    }
  });

  // Automatic backups: when the window closes, and every 30 minutes while it is open.
  let backupDoneBeforeClose = false;
  let closing = false;
  win.on('close', (event) => {
    if (backupDoneBeforeClose) return;
    event.preventDefault();
    if (closing) return;
    closing = true;
    askBackupBeforeClose(win)
      .catch(() => true)
      .then((goOn) => {
        if (!goOn) {
          closing = false;
          return;
        }
        const giveUp = new Promise((resolve) => setTimeout(resolve, 4000));
        return Promise.race([writeAutoBackup(win), giveUp])
          .catch(() => {})
          .finally(() => {
            backupDoneBeforeClose = true;
            if (!win.isDestroyed()) win.close();
          });
      });
  });
  const timer = setInterval(() => {
    writeAutoBackup(win).catch(() => {});
  }, AUTO_BACKUP_EVERY_MS);
  win.on('closed', () => clearInterval(timer));
  win.webContents.once('did-finish-load', () => {
    setTimeout(() => writeAutoBackup(win).catch(() => {}), 60 * 1000);
  });

  win.loadURL(`app://${APP.host}/`);
}

// ---------------------------------------------------------------------------
// Automatic backups to Documents/DepEd FS Backups (one file per day, last 10 kept).
// The page builds the same backup file as Settings → Back up data, so any of these
// files can be brought back with Restore from a file.
const AUTO_BACKUP_EVERY_MS = 30 * 60 * 1000;
const AUTO_BACKUP_KEEP = 10;
const AUTO_BACKUP_PATTERN = new RegExp(`^${APP.backupPrefix}\\d{4}-\\d{2}-\\d{2}\\.json$`);
let lastBackupData = null;

function defaultBackupFolder() {
  return path.join(app.getPath('documents'), APP.backupFolder);
}

// The backup folder can be changed in Settings (saved in this app's own settings file).
function backupSettingsFile() {
  return path.join(app.getPath('userData'), 'backup-settings.json');
}
function customBackupFolder() {
  try {
    const saved = JSON.parse(fs.readFileSync(backupSettingsFile(), 'utf8'));
    return typeof saved.folder === 'string' && saved.folder ? saved.folder : null;
  } catch {
    return null;
  }
}
function setCustomBackupFolder(folder) {
  fs.mkdirSync(path.dirname(backupSettingsFile()), { recursive: true });
  if (folder) fs.writeFileSync(backupSettingsFile(), JSON.stringify({ folder }), 'utf8');
  else fs.rmSync(backupSettingsFile(), { force: true });
  lastBackupData = null; // write a fresh automatic backup into the new folder next time
}

function backupFolder() {
  return customBackupFolder() || defaultBackupFolder();
}

function localDateStamp(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function writeAutoBackup(win) {
  if (win.isDestroyed()) return;
  const json = await win.webContents.executeJavaScript(
    'typeof window.__depedCreateBackup === "function" ? window.__depedCreateBackup() : null',
    true
  );
  if (typeof json !== 'string' || json.length === 0) return;
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    return;
  }
  const dataText = JSON.stringify(parsed.data || {});
  // Nothing saved yet (a fresh install): no file needed.
  if (!parsed.hasAmounts) return;
  delete parsed.hasAmounts;
  if (dataText === lastBackupData) return;

  const folder = backupFolder();
  await fs.promises.mkdir(folder, { recursive: true });
  const filePath = path.join(folder, `${APP.backupPrefix}${localDateStamp()}.json`);
  await fs.promises.writeFile(filePath, JSON.stringify(parsed), 'utf8');
  lastBackupData = dataText;

  const files = (await fs.promises.readdir(folder)).filter((f) => AUTO_BACKUP_PATTERN.test(f)).sort();
  const extra = files.slice(0, Math.max(0, files.length - AUTO_BACKUP_KEEP));
  await Promise.all(extra.map((f) => fs.promises.unlink(path.join(folder, f)).catch(() => {})));

  if (!win.isDestroyed()) {
    win.webContents.send('auto-backup-saved', { path: filePath, folder, at: new Date().toISOString() });
  }
}

// "Back up before closing?" when amounts changed since the last backup file.
// Resolves true to go on closing, false to keep the app open.
async function askBackupBeforeClose(win) {
  if (win.isDestroyed()) return true;
  // A page that does not answer within 5 seconds (frozen) does not keep the app from closing.
  const raw = await Promise.race([
    win.webContents.executeJavaScript(
      'typeof window.__depedClosePrompt === "function" ? window.__depedClosePrompt() : null',
      true
    ),
    new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
  ]);
  if (typeof raw !== 'string') return true;
  const info = JSON.parse(raw);
  if (!info || !info.ask) return true;
  const when = info.lastFileBackup
    ? `Your last backup file was saved on ${new Date(info.lastFileBackup).toLocaleString()}.`
    : 'No backup file has been saved on this computer yet.';
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    title: APP.title,
    message: 'Back up before closing?',
    detail:
      `${info.changes} amount${info.changes === 1 ? ' was' : 's were'} changed since then. ${when}\n\n` +
      'A backup file can be kept on a flash drive or a shared folder, in case this computer breaks.',
    buttons: ['Back up now', 'Close without backup', 'Cancel'],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
  });
  if (response === 2) return false;
  if (response === 1) return true;
  const json = await win.webContents.executeJavaScript('window.__depedCreateBackup()', true);
  const backup = JSON.parse(json);
  delete backup.hasAmounts;
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Save backup file',
    defaultPath: path.join(backupFolder(), `deped-backup-${localDateStamp()}.json`),
    filters: [{ name: 'Backup file', extensions: ['json'] }],
  });
  if (canceled || !filePath) return false;
  await fs.promises.writeFile(filePath, JSON.stringify(backup), 'utf8');
  await win.webContents
    .executeJavaScript(`window.__depedFileBackupSaved && window.__depedFileBackupSaved(${JSON.stringify(backup.createdAt)})`, true)
    .catch(() => {});
  return true;
}

app.setName(APP.name);
// Each app keeps its own saved data (separate profile folder).
if (IS_FUNDS) app.setPath('userData', path.join(app.getPath('appData'), APP.name));

// One copy at a time (two copies would share the same saved data and overwrite each other).
// Opening the app again brings the window that is already open to the front.
const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
}

// Only files this app just saved can be shown or opened from the page.
const downloadedFiles = new Set();
ipcMain.handle('download-show-in-folder', (_event, filePath) => {
  if (downloadedFiles.has(filePath)) shell.showItemInFolder(filePath);
});
ipcMain.handle('download-open-file', async (_event, filePath) => {
  if (downloadedFiles.has(filePath)) await shell.openPath(filePath);
});
ipcMain.handle('open-backup-folder', async () => {
  const folder = backupFolder();
  await fs.promises.mkdir(folder, { recursive: true });
  await shell.openPath(folder);
});
ipcMain.handle('backup-folder-path', () => backupFolder());
ipcMain.handle('backup-folder-info', () => ({
  path: backupFolder(),
  isDefault: !customBackupFolder(),
  defaultPath: defaultBackupFolder(),
}));
ipcMain.handle('choose-backup-folder', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Choose the backup folder',
    defaultPath: backupFolder(),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (canceled || !filePaths[0]) return null;
  setCustomBackupFolder(filePaths[0]);
  return backupFolder();
});
ipcMain.handle('reset-backup-folder', () => {
  setCustomBackupFolder(null);
  return backupFolder();
});
ipcMain.handle('app-version', () => app.getVersion());

app.whenReady().then(() => {
  if (!gotSingleLock) return;
  const distDir = path.resolve(resolveDistDir());

  protocol.handle('app', (request) => {
    const parsed = new URL(request.url);
    let relPath = decodeURIComponent(parsed.pathname || '/');
    if (relPath === '/' || relPath === '') {
      relPath = '/index.html';
    }
    const candidate = path.resolve(distDir, '.' + relPath);
    const isInsideDist =
      candidate === distDir || candidate.startsWith(distDir + path.sep);
    const targetFile =
      isInsideDist && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : path.join(distDir, 'index.html');

    return net.fetch(pathToFileURL(targetFile).toString());
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
