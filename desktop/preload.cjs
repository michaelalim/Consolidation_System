// Small, safe bridge between the app page and the desktop shell.
// It only tells the page when a download finished and lets it reveal/open that file.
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
});
