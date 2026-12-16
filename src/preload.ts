import { contextBridge, ipcRenderer } from 'electron';

const domeApp: DomeApp = {
  print: () => ipcRenderer.invoke('print'),
  exportPdf: (options) => ipcRenderer.invoke('export-pdf', options),
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
};

contextBridge.exposeInMainWorld('domeApp', domeApp);
