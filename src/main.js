const { app, BrowserWindow, ipcMain, dialog, nativeTheme } = require('electron');
const fs = require('fs');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0a0a0a' : '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  if (!app.isPackaged) {
    win.webContents.on('console-message', (_event, _level, message) => {
      console.log('[renderer]', message);
    });
  }

  return win;
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Drives both the native window chrome and the page's prefers-color-scheme.
ipcMain.handle('set-theme', (_event, theme) => {
  if (['system', 'light', 'dark'].includes(theme)) nativeTheme.themeSource = theme;
});

ipcMain.handle('print', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  return new Promise((resolve) => {
    win.webContents.print({ silent: false }, (success, reason) => {
      resolve({ success, reason });
    });
  });
});

ipcMain.handle('export-pdf', async (event, { defaultName, pageSize, landscape }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Export PDF',
    defaultPath: defaultName || 'dome-plan.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return { canceled: true };

  const data = await win.webContents.printToPDF({
    pageSize: pageSize || 'Letter',
    landscape: !!landscape,
    printBackground: true,
    margins: { marginType: 'none' },
  });
  fs.writeFileSync(filePath, data);
  return { canceled: false, filePath };
});
