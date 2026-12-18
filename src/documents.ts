// Saving and opening .dome files. The main process owns the file path, so the
// interface can never name a file to write.
import { BrowserWindow, dialog, ipcMain } from 'electron';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

interface Doc {
  contents: string;
  dirty: boolean;
  path?: string;
  /** Picked in the Open dialog, and not yet accepted by the interface. */
  opening?: string;
}

const docs = new WeakMap<BrowserWindow, Doc>();
const filters = [{ name: 'Dome design', extensions: ['dome'] }];

function docFor(win: BrowserWindow) {
  let doc = docs.get(win);
  if (!doc) docs.set(win, (doc = { contents: '', dirty: false }));
  return doc;
}

function showTitle(win: BrowserWindow) {
  const { path, dirty } = docFor(win);
  const name = path ? basename(path) : 'Untitled';
  win.setTitle(`${name}${dirty ? ' (edited)' : ''} - Paper Dome Designer`);
  win.setDocumentEdited(dirty);
}

/** Writes the design, asking where if need be. Returns false if cancelled or it failed. */
function save(win: BrowserWindow, saveAs = false) {
  const doc = docFor(win);
  const path =
    (!saveAs && doc.path) ||
    dialog.showSaveDialogSync(win, { title: 'Save design', defaultPath: doc.path ?? 'design.dome', filters });
  if (!path) return false;
  try {
    writeFileSync(path, doc.contents);
  } catch (error) {
    dialog.showErrorBox('Could not save the design', String(error));
    return false;
  }
  doc.path = path;
  doc.dirty = false;
  showTitle(win);
  return true;
}

/** Offers to save unsaved changes. Returns false to stop what was about to happen. */
function settleChanges(win: BrowserWindow) {
  if (!docFor(win).dirty) return true;
  const choice = dialog.showMessageBoxSync(win, {
    type: 'warning',
    message: 'Save the changes to your design?',
    detail: 'They will be lost if you don’t save them.',
    buttons: ['Save', 'Don’t Save', 'Cancel'],
    defaultId: 0,
    cancelId: 2,
  });
  return choice === 1 || (choice === 0 && save(win));
}

export function watchDocument(win: BrowserWindow) {
  win.on('close', (event) => {
    if (!settleChanges(win)) event.preventDefault();
  });
  // A reload starts a fresh design, which must not overwrite the file.
  win.webContents.on('did-finish-load', () => {
    docs.delete(win);
    showTitle(win);
  });
}

export function handleDocuments() {
  const windowOf = (event: Electron.IpcMainInvokeEvent) => BrowserWindow.fromWebContents(event.sender)!;

  ipcMain.handle('set-document', (event, { contents, dirty }: DocumentState) => {
    const win = windowOf(event);
    Object.assign(docFor(win), { contents, dirty });
    showTitle(win);
  });

  ipcMain.handle('save-design', (event, saveAs: boolean): SaveDesignResult => {
    const win = windowOf(event);
    return save(win, saveAs) ? { saved: true, name: basename(docFor(win).path!) } : { saved: false };
  });

  ipcMain.handle('open-design', (event): OpenDesignResult => {
    const win = windowOf(event);
    const wasDirty = docFor(win).dirty;
    if (!settleChanges(win)) return { opened: false };
    // Saving on the way counts, even if the Open dialog is then cancelled.
    const { path: current } = docFor(win);
    const savedName = wasDirty && !docFor(win).dirty && current ? basename(current) : undefined;

    const [path] =
      dialog.showOpenDialogSync(win, { title: 'Open design', filters, properties: ['openFile'] }) ?? [];
    if (!path) return { opened: false, savedName };
    try {
      if (statSync(path).size > 5_000_000) throw new Error('The file is too large to be a design.');
      docFor(win).opening = path;
      return { opened: true, contents: readFileSync(path, 'utf8'), name: basename(path), savedName };
    } catch (error) {
      dialog.showErrorBox('Could not open the design', String(error));
      return { opened: false, savedName };
    }
  });

  ipcMain.handle('import-model', (event): ImportModelResult => {
    const [path] =
      dialog.showOpenDialogSync(windowOf(event), {
        title: 'Choose a 3D model',
        filters: [{ name: 'OBJ model', extensions: ['obj'] }],
        properties: ['openFile'],
      }) ?? [];
    if (!path) return { opened: false };
    try {
      if (statSync(path).size > 3_000_000)
        throw new Error('The file is too large. Simplify the model first.');
      return { opened: true, name: basename(path), contents: readFileSync(path, 'utf8') };
    } catch (error) {
      dialog.showErrorBox('Could not open the model', String(error));
      return { opened: false };
    }
  });

  ipcMain.handle('accept-design', (event) => {
    const win = windowOf(event);
    const doc = docFor(win);
    Object.assign(doc, { path: doc.opening, dirty: false, opening: undefined });
    showTitle(win);
  });
}
