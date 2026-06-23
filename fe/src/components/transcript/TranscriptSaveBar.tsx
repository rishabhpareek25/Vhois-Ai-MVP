import { IconCheck, IconGlobe } from "../icons/Icons";

export type TranscriptSaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

type Props = {
  status: TranscriptSaveStatus;
  changeCount: number;
  onSave: () => void;
  onTranslate?: () => void;
  translating?: boolean;
  canTranslate?: boolean;
};

export function TranscriptSaveBar({
  status,
  changeCount,
  onSave,
  onTranslate,
  translating = false,
  canTranslate = false,
}: Props) {
  const dirty = status === "dirty" || status === "error";
  const saving = status === "saving";

  return (
    <div className={`tx-save-bar ${dirty ? "dirty" : ""} ${status === "saved" ? "saved" : ""}`}>
      <div className="tx-save-bar-copy">
        {translating && <span>Translating transcript to English…</span>}
        {!translating && saving && <span>Saving transcript…</span>}
        {!translating && !saving && status === "saved" && (
          <span className="tx-save-bar-ok"><IconCheck size={14} /> All changes saved</span>
        )}
        {!translating && !saving && status === "error" && <span className="tx-save-bar-err">Save failed — try again</span>}
        {!translating && !saving && dirty && (
          <span>{changeCount} unsaved change{changeCount === 1 ? "" : "s"} · auto-save in a moment</span>
        )}
        {!translating && !saving && status === "idle" && !dirty && (
          <span className="tx-save-bar-muted">Speaker names, segment text, and assignments sync here</span>
        )}
      </div>
      <div className="tx-save-bar-actions">
        {onTranslate && (
          <button
            type="button"
            className="btn btn-sm tx-save-bar-translate"
            disabled={!canTranslate || translating || saving}
            onClick={onTranslate}
            title="Translate all segments to English using AI context"
          >
            <IconGlobe size={14} aria-hidden />
            {translating ? "Translating…" : "Translate to English"}
          </button>
        )}
        <button
          type="button"
          className={`btn btn-sm tx-save-bar-btn ${dirty ? "btn-primary" : ""}`}
          disabled={saving || translating || !dirty}
          onClick={onSave}
        >
          {saving ? "Saving…" : "Save transcript"}
        </button>
      </div>
    </div>
  );
}
