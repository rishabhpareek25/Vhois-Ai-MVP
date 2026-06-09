import { IconChevronRight, IconFileAudio } from "../icons/Icons";
import type { JobListItem } from "../../types";
import { formatDateTime } from "../../utils/audio";
import { statusLabel } from "../../utils/helpers";

export type CaptureItemProps = {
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

export function CaptureListItem({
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
}: CaptureItemProps) {
  const kind = statusKind(job.status);
  const name = job.fileName || "Untitled capture";

  if (editing) {
    return (
      <div className="lib-item lib-item-edit" role="listitem">
        <input
          className="lib-item-rename"
          value={editName}
          onChange={(e) => onRenameChange(e.target.value)}
          autoFocus
          disabled={renameBusy}
          onKeyDown={(e) => {
            if (e.key === "Enter") onRenameSave();
            if (e.key === "Escape") onRenameCancel();
          }}
        />
        <div className="lib-item-edit-actions">
          <button type="button" className="lib-item-link" disabled={renameBusy} onClick={onRenameCancel}>Cancel</button>
          <button type="button" className="lib-item-link lib-item-link-strong" disabled={renameBusy || !editName.trim()} onClick={onRenameSave}>
            {renameBusy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="lib-item" role="listitem">
      <button type="button" className="lib-item-open" onClick={onOpen}>
        <span className="lib-item-icon"><IconFileAudio size={18} /></span>
        <span className="lib-item-body">
          <span className="lib-item-name" title={name}>{name}</span>
          <span className="lib-item-meta">{job.language.toUpperCase()} · {formatDateTime(job.createdAt)}</span>
        </span>
        <span className={`lib-status-pill lib-status-pill-${kind}`}>{statusLabel(job.status)}</span>
        <IconChevronRight className="lib-item-chevron" size={18} />
      </button>
      <div className="lib-item-actions">
        <button type="button" className="lib-item-link" onClick={onRenameStart}>Rename</button>
        <button type="button" className="lib-item-link lib-item-link-danger" disabled={deleting} onClick={onDelete}>Delete</button>
      </div>
    </div>
  );
}
