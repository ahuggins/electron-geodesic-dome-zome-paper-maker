const { ipcRenderer } = require('electron');

// contextIsolation is disabled, so preload shares the renderer's global
// scope directly — no contextBridge needed.
window.domeApp = {
  print: () => ipcRenderer.invoke('print'),
  exportPdf: (opts) => ipcRenderer.invoke('export-pdf', opts),
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
};
