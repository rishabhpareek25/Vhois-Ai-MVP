import { IconX, IconCheck } from "../icons/Icons";
import { MINUTES_TEMPLATES, OUTPUT_FORMATS, getTemplate } from "../../utils/minutesTemplates";
import type { MinutesTemplateKey, MinutesVersionEntry, OutputFormatKey } from "../../types/minutes";
import type { ExportFormat } from "../../utils/minutesExport";
import type { MobileMinutesSheet } from "./MobileMinutesActions";

type Props = {
  sheet: MobileMinutesSheet;
  onClose: () => void;
  selectedTemplate: MinutesTemplateKey;
  selectedFormat: OutputFormatKey;
  versions: MinutesVersionEntry[];
  activeVersionId: string | null;
  hasMinutes: boolean;
  onSelectTemplate: (key: MinutesTemplateKey) => void;
  onSelectFormat: (key: OutputFormatKey) => void;
  onSelectVersion: (id: string) => void;
  onExport: (format: ExportFormat) => void;
  onCopy: () => void;
};

export function MobileMinutesSheets({
  sheet,
  onClose,
  selectedTemplate,
  selectedFormat,
  versions,
  activeVersionId,
  hasMinutes,
  onSelectTemplate,
  onSelectFormat,
  onSelectVersion,
  onExport,
  onCopy,
}: Props) {
  if (!sheet) return null;

  const titles: Record<NonNullable<MobileMinutesSheet>, string> = {
    templates: "Templates",
    format: "Output Format",
    history: "Version History",
    export: "Quick Export",
  };

  return (
    <div className="tx-sheet-backdrop" onClick={onClose} role="presentation">
      <div className="tx-sheet tx-sheet-mom" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="tx-sheet-handle" aria-hidden />
        <div className="tx-sheet-head">
          <h3>{sheet === "templates" ? "Templates" : titles[sheet]}</h3>
          <button type="button" className="tx-sheet-close" aria-label="Close" onClick={onClose}>
            <IconX size={18} />
          </button>
        </div>
        <div className="tx-sheet-body mom-sheet-body">
          {sheet === "templates" && (
            <>
              <div className="mom-sidebar-selected">
                <strong>{getTemplate(selectedTemplate).label}</strong>
                <p>{getTemplate(selectedTemplate).description}</p>
              </div>
              <div className="mom-sidebar-list">
                {MINUTES_TEMPLATES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`mom-sidebar-item ${selectedTemplate === t.key ? "active" : ""}`}
                    onClick={() => { onSelectTemplate(t.key); onClose(); }}
                  >
                    <span>{t.icon} {t.label}</span>
                    {selectedTemplate === t.key && <IconCheck size={14} />}
                  </button>
                ))}
              </div>
            </>
          )}
          {sheet === "format" && (
            <div className="mom-sidebar-list">
              {OUTPUT_FORMATS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`mom-sidebar-item mom-format-item ${selectedFormat === f.key ? "active" : ""}`}
                  onClick={() => { onSelectFormat(f.key); onClose(); }}
                >
                  <span><strong>{f.label}</strong><em>{f.subtitle}</em></span>
                  {selectedFormat === f.key && <IconCheck size={14} />}
                </button>
              ))}
            </div>
          )}
          {sheet === "history" && (
            <div className="mom-version-list">
              {versions.length === 0 ? (
                <p className="mom-sidebar-empty">No versions yet</p>
              ) : (
                versions.map((v, i) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`mom-version-item ${activeVersionId === v.id ? "active" : ""}`}
                    onClick={() => { onSelectVersion(v.id); onClose(); }}
                  >
                    <span className="mom-version-label">{v.version}{i === 0 && <span className="mom-latest-tag">Latest</span>}</span>
                    <span className="mom-version-time">{new Date(v.createdAt).toLocaleString()}</span>
                  </button>
                ))
              )}
            </div>
          )}
          {sheet === "export" && (
            <>
              <div className="mom-export-grid mobile">
                {(["pdf", "docx", "txt", "md"] as ExportFormat[]).map((fmt) => (
                  <button key={fmt} type="button" className="mom-export-btn" disabled={!hasMinutes} onClick={() => onExport(fmt)}>
                    {fmt.toUpperCase()}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-ghost btn-block" disabled={!hasMinutes} onClick={onCopy}>
                Copy to clipboard
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
