const { app, BrowserWindow, protocol, net, shell } = require('electron');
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
  const packagedIcon = path.join(__dirname, 'public', 'pwa-512x512.png');
  const localIcon = path.join(__dirname, '..', 'public', 'pwa-512x512.png');
  return fs.existsSync(packagedIcon) ? packagedIcon : localIcon;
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
    },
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
