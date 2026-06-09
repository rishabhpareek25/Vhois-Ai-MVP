import { IconChevronRight } from "../icons/Icons";
import type { JobListItem } from "../../types";
import { formatDateTime } from "../../utils/audio";
import { statusLabel } from "../../utils/helpers";

export type LibraryRowProps = {
  job: JobListItem;
  editing: boolean;
  editName: string;
  renameBusy: boolean;
  deleting: boolean;
  onOpen: () => void;
  onRenameStart: () => void;
  onRenameChange: (v: string) => void;
  onRenameSave: () => void;
  onRenameCancel: () => void;
  onDelete: () => void;
};

function statusKind(s: string) {
  if (s === "FAILED") return "failed";
  if (s === "TRANSCRIPT_READY" || s === "MOM_READY") return "ready";
  if (s.includes("PROCESSING") || s === "UPLOADING" || s === "STARTING") return "processing";
  return "idle";
}

export function LibraryRow({
  job,
  editing,
  editName,
  renameBusy,
  deleting,
  onOpen,
  onRenameStart,
  onRenameChange,
  onRenameSave,
  onRenameCancel,
  onDelete,
}: LibraryRowProps) {
  const kind = statusKind(job.status);

  if (editing) {
    return (
      <li className="lib-item lib-item-edit">
        <input
          className="lib-rename-input"
          value={editName}
          onChange={(e) => onRenameChange(e.target.value)}
          placeholder="Name"
          autoFocus
          disabled={renameBusy}
          onKeyDown={(e) => {
            if (e.key === "Enter") onRenameSave();
            if (e.key === "Escape") onRenameCancel();
          }}
        />
        <div className="lib-row-actions">
          <button type="button" className="lib-row-btn" disabled={renameBusy} onClick={onRenameCancel}>Cancel</button>
          <button type="button" className="lib-row-btn lib-row-btn-primary" disabled={renameBusy || !editName.trim()} onClick={onRenameSave}>
            {renameBusy ? "Saving…" : "Save"}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="lib-item">
      <button type="button" className="lib-item-open" onClick={onOpen}>
        <span className={`lib-status-dot lib-status-${kind}`} aria-hidden />
        <span className="lib-item-text">
          <span className="lib-item-name">{job.fileName || "Untitled capture"}</span>
          <span className="lib-item-meta">
            {statusLabel(job.status)} · {job.language.toUpperCase()} · {formatDateTime(job.createdAt)}
          </span>
        </span>
        <IconChevronRight className="lib-item-chevron" size={18} />
      </button>
      <div className="lib-row-actions">
        <button type="button" className="lib-row-btn" onClick={onRenameStart}>Rename</button>
        <button type="button" className="lib-row-btn lib-row-btn-danger" disabled={deleting} onClick={onDelete}>Delete</button>
      </div>
    </li>
  );
}
