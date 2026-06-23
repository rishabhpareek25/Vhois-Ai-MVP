import { IconCheck } from "../icons/Icons";

export type ContentSaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

type Props = {
  status: ContentSaveStatus;
  label?: string;
  onSave: () => void;
};

export function ContentSaveBar({ status, label = "notes", onSave }: Props) {
  const dirty = status === "dirty" || status === "error";
  const saving = status === "saving";

  return (
    <div className={`content-save-bar ${dirty ? "dirty" : ""} ${status === "saved" ? "saved" : ""}`}>
      <div className="content-save-bar-copy">
        {saving && <span>Saving your {label}…</span>}
        {status === "saved" && (
          <span className="content-save-bar-ok">
            <IconCheck size={14} /> All changes saved
          </span>
        )}
        {status === "error" && <span className="content-save-bar-err">Save failed — try again</span>}
        {dirty && !saving && <span>Unsaved changes · auto-save in a moment</span>}
        {status === "idle" && !dirty && (
          <span className="content-save-bar-muted">Add your own points in any section below</span>
        )}
      </div>
      <button
        type="button"
        className={`btn btn-sm content-save-bar-btn ${dirty ? "btn-primary" : ""}`}
        disabled={saving || !dirty}
        onClick={onSave}
      >
        {saving ? "Saving…" : `Save ${label}`}
      </button>
    </div>
  );
}
