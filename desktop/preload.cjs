// Small, safe bridge between the app page and the desktop shell.
// It tells the page when a download or automatic backup finished, lets it reveal/open
// that file or the backup folder, and gives the app's version.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('depedDesktop', {
  onDownloadDone(callback) {
    const listener = (_event, info) => callback(info);
    ipcRenderer.on('download-done', listener);
    return () => ipcRenderer.removeListener('download-done', listener);
  },
  showInFolder(filePath) {
    return ipcRenderer.invoke('download-show-in-folder', filePath);
  },
  openFile(filePath) {
    return ipcRenderer.invoke('download-open-file', filePath);
  },
  onAutoBackupSaved(callback) {
    const listener = (_event, info) => callback(info);
    ipcRenderer.on('auto-backup-saved', listener);
    return () => ipcRenderer.removeListener('auto-backup-saved', listener);
  },
  openBackupFolder() {
    return ipcRenderer.invoke('open-backup-folder');
  },
  backupFolderPath() {
    return ipcRenderer.invoke('backup-folder-path');
  },
  backupFolderInfo() {
    return ipcRenderer.invoke('backup-folder-info');
  },
  chooseBackupFolder() {
    return ipcRenderer.invoke('choose-backup-folder');
  },
  resetBackupFolder() {
    return ipcRenderer.invoke('reset-backup-folder');
  },
  appVersion() {
    return ipcRenderer.invoke('app-version');
  },
});
