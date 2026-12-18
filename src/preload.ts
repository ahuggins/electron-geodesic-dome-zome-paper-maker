import { contextBridge, ipcRenderer } from 'electron';

const domeApp: DomeApp = {
  print: () => ipcRenderer.invoke('print'),
  exportPdf: (options) => ipcRenderer.invoke('export-pdf', options),
  setDocument: (state) => ipcRenderer.invoke('set-document', state),
  saveDesign: (saveAs) => ipcRenderer.invoke('save-design', saveAs),
  openDesign: () => ipcRenderer.invoke('open-design'),
  importModel: () => ipcRenderer.invoke('import-model'),
  acceptDesign: () => ipcRenderer.invoke('accept-design'),
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
};

contextBridge.exposeInMainWorld('domeApp', domeApp);
