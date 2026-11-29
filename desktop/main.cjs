const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'DepEd Region VI Financial Statement System',
    icon: path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const packagedDist = path.join(__dirname, 'dist', 'index.html');
  const localDist = path.join(__dirname, '..', 'dist', 'index.html');
  const entryHtml = fs.existsSync(packagedDist) ? packagedDist : localDist;

  win.loadFile(entryHtml);
}

app.whenReady().then(() => {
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
