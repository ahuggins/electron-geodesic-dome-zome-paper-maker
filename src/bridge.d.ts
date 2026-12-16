// Shared by the preload script, the main process and the interface.
type PaperSize = 'Letter' | 'A4';

interface ExportPdfOptions {
  defaultName?: string;
  pageSize?: PaperSize;
  landscape?: boolean;
}

type ExportPdfResult = { canceled: true } | { canceled: false; filePath: string };

interface DomeApp {
  print(): Promise<{ success: boolean; reason: string }>;
  exportPdf(options: ExportPdfOptions): Promise<ExportPdfResult>;
  versions: Record<'node' | 'chrome' | 'electron', string>;
}

interface Window {
  domeApp: DomeApp;
}
