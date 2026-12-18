// Shared by the preload script, the main process and the interface.
type PaperSize = 'Letter' | 'A4';

interface ExportPdfOptions {
  defaultName?: string;
  pageSize?: PaperSize;
  landscape?: boolean;
}

type ExportPdfResult = { canceled: true } | { canceled: false; filePath: string };

interface DocumentState {
  /** The design as it would be written to disk. */
  contents: string;
  dirty: boolean;
}

type SaveDesignResult = { saved: false } | { saved: true; name: string };

/** `savedName` is set when unsaved changes were saved before opening. */
type OpenDesignResult =
  | { opened: false; savedName?: string }
  | { opened: true; contents: string; name: string; savedName?: string };

/** A 3D model file picked in the Import dialog. */
type ImportModelResult = { opened: false } | { opened: true; name: string; contents: string };

interface DomeApp {
  setDocument(state: DocumentState): Promise<void>;
  saveDesign(saveAs: boolean): Promise<SaveDesignResult>;
  openDesign(): Promise<OpenDesignResult>;
  importModel(): Promise<ImportModelResult>;
  /** Call once an opened file has been read successfully. */
  acceptDesign(): Promise<void>;
  print(): Promise<{ success: boolean; reason: string }>;
  exportPdf(options: ExportPdfOptions): Promise<ExportPdfResult>;
  versions: Record<'node' | 'chrome' | 'electron', string>;
}

interface Window {
  domeApp: DomeApp;
}
