import { IconCheck } from "../icons/Icons";
import { MINUTES_TEMPLATES, OUTPUT_FORMATS, getTemplate } from "../../utils/minutesTemplates";
import type { MinutesTemplateKey, MinutesVersionEntry, OutputFormatKey } from "../../types/minutes";
import type { ExportFormat } from "../../utils/minutesExport";

type Props = {
  selectedTemplate: MinutesTemplateKey;
  selectedFormat: OutputFormatKey;
  versions: MinutesVersionEntry[];
  activeVersionId: string | null;
  hasMinutes: boolean;
  onSelectTemplate: (key: MinutesTemplateKey) => void;
  onSelectFormat: (key: OutputFormatKey) => void;
  onSelectVersion: (id: string) => void;
  onExport: (format: ExportFormat) => void;
  onViewAllTemplates?: () => void;
};

export function MinutesRightSidebar({
  selectedTemplate,
  selectedFormat,
  versions,
  activeVersionId,
  hasMinutes,
  onSelectTemplate,
  onSelectFormat,
  onSelectVersion,
  onExport,
  onViewAllTemplates,
}: Props) {
  const selected = getTemplate(selectedTemplate);
  const sidebarTemplates = MINUTES_TEMPLATES.filter((t) => t.key !== selectedTemplate).slice(0, 3);

  return (
    <aside className="mom-sidebar">
      <section className="mom-sidebar-panel">
        <div className="mom-sidebar-panel-head">
          <span className="mom-section-label">Templates</span>
          <button type="button" className="mom-link-btn">Manage</button>
        </div>
        <div className="mom-sidebar-selected">
          <strong>{selected.label}</strong>
          <p>{selected.description}</p>
        </div>
        <div className="mom-sidebar-list">
          {sidebarTemplates.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`mom-sidebar-item ${selectedTemplate === t.key ? "active" : ""}`}
              onClick={() => onSelectTemplate(t.key)}
            >
              <span>{t.label}</span>
              {selectedTemplate === t.key && <IconCheck size={14} />}
            </button>
          ))}
        </div>
        {onViewAllTemplates && (
          <button type="button" className="mom-link-btn mom-sidebar-foot-link" onClick={onViewAllTemplates}>
            View all templates →
          </button>
        )}
      </section>

      <section className="mom-sidebar-panel">
        <div className="mom-sidebar-panel-head">
          <span className="mom-section-label">Output Formats</span>
        </div>
        <div className="mom-sidebar-list">
          {OUTPUT_FORMATS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`mom-sidebar-item mom-format-item ${selectedFormat === f.key ? "active" : ""}`}
              onClick={() => onSelectFormat(f.key)}
            >
              <span>
                <strong>{f.label}</strong>
                <em>{f.subtitle}</em>
              </span>
              {selectedFormat === f.key && <IconCheck size={14} />}
            </button>
          ))}
        </div>
      </section>

      <section className="mom-sidebar-panel">
        <div className="mom-sidebar-panel-head">
          <span className="mom-section-label">Version History</span>
          <button type="button" className="mom-link-btn">View all</button>
        </div>
        <div className="mom-version-list">
          {versions.length === 0 ? (
            <p className="mom-sidebar-empty">No versions yet</p>
          ) : (
            versions.map((v, i) => (
              <button
                key={v.id}
                type="button"
                className={`mom-version-item ${activeVersionId === v.id ? "active" : ""}`}
                onClick={() => onSelectVersion(v.id)}
              >
                <span className="mom-version-label">
                  {v.version}
                  {i === 0 && <span className="mom-latest-tag">Latest</span>}
                </span>
                <span className="mom-version-time">{new Date(v.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              </button>
            ))
          )}
        </div>
      </section>

      <section className="mom-sidebar-panel">
        <div className="mom-sidebar-panel-head">
          <span className="mom-section-label">Quick Export</span>
        </div>
        <div className="mom-export-grid">
          {(["pdf", "docx", "txt", "md"] as ExportFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              className="mom-export-btn"
              disabled={!hasMinutes}
              onClick={() => onExport(fmt)}
            >
              <span className="mom-export-icon" aria-hidden>
                {fmt === "pdf" ? "PDF" : fmt === "docx" ? "DOC" : fmt.toUpperCase()}
              </span>
              {fmt.toUpperCase()}
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
