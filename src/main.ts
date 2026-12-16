import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell } from 'electron';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { handleDocuments, watchDocument } from './documents';

// The credit link on the printed pages (src/renderer/print/credit.ts).
const REPO_URL = 'https://github.com/ahuggins/electron-geodesic-dome-zome-paper-maker';

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0a0a0a' : '#ffffff',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
    },
  });

  watchDocument(win);

  // Set by `npm run dev`, and ignored by packaged apps.
  const devServer = app.isPackaged ? undefined : process.env.DEV_SERVER_URL;
  if (devServer) win.loadURL(devServer);
  else win.loadFile(join(__dirname, '..', 'dist', 'index.html'));

  // Clicking the credit opens the browser instead of replacing the app.
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== REPO_URL) return;
    event.preventDefault();
    shell.openExternal(REPO_URL);
  });

  if (!app.isPackaged) {
    win.webContents.on('console-message', ({ message }) => {
      console.log('[renderer]', message);
    });
  }

  return win;
}

app.whenReady().then(() => {
  // Packaged apps get their icon from the bundle; `npm start` needs it set here.
  if (!app.isPackaged && process.platform === 'darwin') {
    app.dock?.setIcon(join(__dirname, '..', 'build', 'icon.png'));
  }

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

handleDocuments();

ipcMain.handle('print', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender)!;
  return new Promise((resolve) => {
    win.webContents.print({ silent: false }, (success, reason) => {
      resolve({ success, reason });
    });
  });
});

ipcMain.handle(
  'export-pdf',
  async (event, { defaultName, pageSize, landscape }: ExportPdfOptions): Promise<ExportPdfResult> => {
    const win = BrowserWindow.fromWebContents(event.sender)!;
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
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    writeFileSync(filePath, data);
    return { canceled: false, filePath };
  },
);
