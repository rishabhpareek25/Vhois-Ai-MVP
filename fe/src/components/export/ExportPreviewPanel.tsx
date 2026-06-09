import { useMemo, useState } from "react";
import { EXPORT_FORMAT_CARDS, type ExportFormatKey, type ExportPayload, type PreviewContent } from "../../types/export";
import { ExportPreviewDocument } from "./ExportPreviewDocument";

type Props = {
  payload: ExportPayload | null;
  previewContent: PreviewContent;
  previewFormat: ExportFormatKey;
  onPreviewFormatChange: (f: ExportFormatKey) => void;
  onFullscreen?: () => void;
  compact?: boolean;
};

export function ExportPreviewPanel({
  payload,
  previewContent,
  previewFormat,
  onPreviewFormatChange,
  onFullscreen,
  compact,
}: Props) {
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(100);

  const totalPages = previewContent.kind === "document" ? previewContent.pages.length : 1;
  const safePage = Math.min(page, Math.max(0, totalPages - 1));

  const body = useMemo(() => {
    if (previewContent.kind === "empty") {
      return <div className="exp-preview-empty">{previewContent.message}</div>;
    }
    if (previewContent.kind === "json") {
      return <pre className="exp-preview-code">{previewContent.content}</pre>;
    }
    if (previewContent.kind === "csv") {
      return (
        <div className="exp-preview-csv">
          {previewContent.sections.map((sec) => (
            <div key={sec.title} className="exp-csv-section">
              <h4>{sec.title}</h4>
              <table>
                <thead>
                  <tr>{sec.headers.map((h) => <th key={h}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {sec.rows.map((row, i) => (
                    <tr key={i}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      );
    }
    if (payload) {
      return (
        <ExportPreviewDocument
          payload={payload}
          page={previewContent.pages[safePage] ?? ""}
          pageIndex={safePage}
          totalPages={totalPages}
          variant={previewContent.variant}
        />
      );
    }
    return null;
  }, [previewContent, payload, safePage, totalPages]);

  return (
    <aside className={`exp-preview-panel ${compact ? "compact" : ""}`}>
      <div className="exp-preview-head">
        <h3>Preview</h3>
        <div className="exp-preview-controls">
          <select
            className="exp-preview-format-select"
            value={previewFormat}
            aria-label="Preview format"
            onChange={(e) => {
              setPage(0);
              onPreviewFormatChange(e.target.value as ExportFormatKey);
            }}
          >
            {EXPORT_FORMAT_CARDS.map((f) => (
              <option key={f.key} value={f.key}>{f.title}</option>
            ))}
          </select>
          {onFullscreen && (
            <button type="button" className="exp-icon-btn" aria-label="Expand preview" onClick={onFullscreen}>⛶</button>
          )}
        </div>
      </div>

      <div className="exp-preview-viewport" style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}>
        {body}
      </div>

      {previewContent.kind === "document" && totalPages > 0 && (
        <div className="exp-preview-footer">
          <span>Page {safePage + 1} of {totalPages}</span>
          <div className="exp-preview-pager">
            <button type="button" disabled={safePage <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label="Previous page">‹</button>
            <button type="button" disabled={safePage >= totalPages - 1} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} aria-label="Next page">›</button>
          </div>
          <select className="exp-zoom-select" value={zoom} aria-label="Zoom" onChange={(e) => setZoom(Number(e.target.value))}>
            <option value={75}>75%</option>
            <option value={100}>100%</option>
            <option value={125}>125%</option>
          </select>
        </div>
      )}
    </aside>
  );
}
