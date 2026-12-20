const { app, BrowserWindow, protocol, net, shell, ipcMain } = require('electron');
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
      title: 'DepEd Regional Office VI Fund Statements',
      host: 'deped-ro6-funds.local',
      backupFolder: 'DepEd Fund Statements Backups',
      backupPrefix: 'DepEd-Funds-backup-',
      localDist: 'dist-funds',
    }
  : {
      name: 'DepEd Region VI Financial Statements',
      title: 'DepEd Region VI Financial Statement System',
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
  win.on('close', (event) => {
    if (backupDoneBeforeClose) return;
    event.preventDefault();
    const giveUp = new Promise((resolve) => setTimeout(resolve, 4000));
    Promise.race([writeAutoBackup(win), giveUp])
      .catch(() => {})
      .finally(() => {
        backupDoneBeforeClose = true;
        if (!win.isDestroyed()) win.close();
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

function backupFolder() {
  return path.join(app.getPath('documents'), APP.backupFolder);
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

app.setName(APP.name);
// Each app keeps its own saved data (separate profile folder).
if (IS_FUNDS) app.setPath('userData', path.join(app.getPath('appData'), APP.name));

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
ipcMain.handle('app-version', () => app.getVersion());

app.whenReady().then(() => {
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
