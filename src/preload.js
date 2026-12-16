const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('domeApp', {
  setTheme: (theme) => ipcRenderer.invoke('set-theme', theme),
  print: () => ipcRenderer.invoke('print'),
  exportPdf: (opts) => ipcRenderer.invoke('export-pdf', opts),
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
});
