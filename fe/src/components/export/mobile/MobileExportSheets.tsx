import type { ReactNode } from "react";
import type { ExportFormatKey, ExportPayload, PreviewContent } from "../../../types/export";
import { ExportPreviewPanel } from "../ExportPreviewPanel";
import type { TimeRangePreset } from "../TimeRangeSelector";
import type { ExportTimeRange } from "../../../types/export";

type SheetProps = { open: boolean; title: string; onClose: () => void; children: ReactNode };

function Sheet({ open, title, onClose, children }: SheetProps) {
  if (!open) return null;
  return (
    <div className="exp-sheet-root" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="exp-sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div className="exp-sheet-panel">
        <div className="exp-sheet-head">
          <h3>{title}</h3>
          <button type="button" className="exp-sheet-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="exp-sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function MobilePreviewSheet({
  open,
  onClose,
  payload,
  previewContent,
  previewFormat,
  onPreviewFormatChange,
}: {
  open: boolean;
  onClose: () => void;
  payload: ExportPayload | null;
  previewContent: PreviewContent;
  previewFormat: ExportFormatKey;
  onPreviewFormatChange: (f: ExportFormatKey) => void;
}) {
  return (
    <Sheet open={open} title="Export Preview" onClose={onClose}>
      <ExportPreviewPanel
        payload={payload}
        previewContent={previewContent}
        previewFormat={previewFormat}
        onPreviewFormatChange={onPreviewFormatChange}
        compact
      />
    </Sheet>
  );
}

export function MobileExportActionBar({
  format,
  exporting,
  canExport,
  onPreview,
  onDownload,
}: {
  format: ExportFormatKey;
  exporting: boolean;
  canExport: boolean;
  onPreview: () => void;
  onDownload: () => void;
}) {
  const labels: Record<ExportFormatKey, string> = {
    pdf: "Download PDF",
    docx: "Download DOCX",
    txt: "Download TXT",
    csv: "Download CSV",
    json: "Download JSON",
    md: "Download MD",
  };
  return (
    <nav className="exp-mobile-bar" aria-label="Export actions">
      <button type="button" onClick={onPreview}>Preview</button>
      <button type="button" className="primary" disabled={!canExport || exporting} onClick={onDownload}>
        {exporting ? "Preparing…" : labels[format]}
      </button>
    </nav>
  );
}

export function MobileExportOptionsSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} title="Export options" onClose={onClose}>
      {children}
    </Sheet>
  );
}

export type MobileExportBarExtras = {
  duration: number;
  timeRange: ExportTimeRange;
  timePreset: TimeRangePreset;
  onPresetChange: (p: TimeRangePreset) => void;
  onRangeChange: (r: ExportTimeRange) => void;
  onCopyLink: () => void;
};
