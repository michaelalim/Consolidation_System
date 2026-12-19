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

function resolveDistDir() {
  const packagedDist = path.join(__dirname, 'dist');
  const localDist = path.join(__dirname, '..', 'dist');
  return fs.existsSync(path.join(packagedDist, 'index.html')) ? packagedDist : localDist;
}

function resolveIconPath() {
  // DepEd logo app icon (desktop/icons, built by make-icons.py). Windows shows the .ico best.
  const name = process.platform === 'win32' ? 'icon.ico' : 'icon.png';
  return path.join(__dirname, 'icons', name);
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'DepEd Region VI Financial Statement System',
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
    if (
      url.startsWith('https://accounts.google.com') ||
      url.includes('.firebaseapp.com')
    ) {
      return { action: 'allow' };
    }
    if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://deped-ro6.local')) {
      event.preventDefault();
      if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
        shell.openExternal(url);
      }
    }
  });

  win.loadURL('app://deped-ro6.local/');
}

app.setName('DepEd Region VI Financial Statements');

// Only files this app just saved can be shown or opened from the page.
const downloadedFiles = new Set();
ipcMain.handle('download-show-in-folder', (_event, filePath) => {
  if (downloadedFiles.has(filePath)) shell.showItemInFolder(filePath);
});
ipcMain.handle('download-open-file', async (_event, filePath) => {
  if (downloadedFiles.has(filePath)) await shell.openPath(filePath);
});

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
