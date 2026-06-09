import { useEffect, useMemo, useRef, useState } from "react";
import { deleteJob, renameJob } from "../api/client";
import { CaptureListItem } from "../components/library/CaptureListItem";
import { useJobsLibrary } from "../hooks/useJobsLibrary";
import type { JobListItem } from "../types";
import { formatDateTime } from "../utils/audio";
import { statusLabel } from "../utils/helpers";

type Props = { onNew: () => void; onOpen: (job: JobListItem) => void };
type Filter = "all" | "processing" | "ready" | "failed";

const SWIPE_W = 152;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ready", label: "Ready" },
  { id: "processing", label: "Processing" },
  { id: "failed", label: "Failed" },
];

const PIPELINE = ["Capture", "Transcript", "Intelligence", "Export"];

function statusKind(s: string): Filter | "idle" {
  if (s === "FAILED") return "failed";
  if (s === "TRANSCRIPT_READY" || s === "MOM_READY") return "ready";
  if (s.includes("PROCESSING") || s === "UPLOADING" || s === "STARTING") return "processing";
  return "idle";
}

function RenameForm({
  value, busy, onChange, onSave, onCancel,
}: {
  value: string; busy: boolean; onChange: (v: string) => void; onSave: () => void; onCancel: () => void;
}) {
  return (
    <div className="rename-form" onClick={(e) => e.stopPropagation()}>
      <input className="rename-input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Name" autoFocus disabled={busy}
        onKeyDown={(e) => { if (e.key === "Enter") onSave(); if (e.key === "Escape") onCancel(); }} />
      <div className="rename-actions">
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-sm" disabled={busy || !value.trim()} onClick={onSave}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </div>
  );
}

function SwipeRow({
  job, open, editing, editName, renameBusy, onOpenChange, onOpen, onDelete,
  onRenameStart, onRenameChange, onRenameSave, onRenameCancel, deleting,
}: {
  job: JobListItem; open: boolean; editing: boolean; editName: string; renameBusy: boolean;
  onOpenChange: (o: boolean) => void; onOpen: () => void; onDelete: () => void;
  onRenameStart: () => void; onRenameChange: (v: string) => void;
  onRenameSave: () => void; onRenameCancel: () => void; deleting: boolean;
}) {
  const kind = statusKind(job.status);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touch = useRef({ x: 0, base: 0 });

  useEffect(() => { if (!open) setOffset(0); }, [open]);

  if (editing) {
    return (
      <div className="swipe-item rename-item">
        <RenameForm value={editName} busy={renameBusy} onChange={onRenameChange} onSave={onRenameSave} onCancel={onRenameCancel} />
      </div>
    );
  }

  const handleStart = (x: number) => { touch.current = { x, base: open ? -SWIPE_W : offset }; setDragging(true); };
  const handleMove = (x: number) => { if (dragging) setOffset(Math.min(0, Math.max(-SWIPE_W, touch.current.base + (x - touch.current.x)))); };
  const handleEnd = () => {
    setDragging(false);
    setOffset((cur) => { const next = cur < -SWIPE_W / 2 ? -SWIPE_W : 0; onOpenChange(next < 0); return next; });
  };
  const handleTap = () => { if (offset < 0 || open) { setOffset(0); onOpenChange(false); return; } onOpen(); };

  return (
    <div className="swipe-item">
      <div className="swipe-item-action">
        <button type="button" className="swipe-act-rename" onClick={(e) => { e.stopPropagation(); onRenameStart(); }}>Rename</button>
        <button type="button" className="swipe-act-delete" disabled={deleting} onClick={(e) => { e.stopPropagation(); onDelete(); }}>Delete</button>
      </div>
      <div className={`swipe-item-panel${dragging ? " dragging" : ""}`} style={{ transform: `translateX(${open ? -SWIPE_W : offset}px)` }}
        onTouchStart={(e) => handleStart(e.touches[0].clientX)} onTouchMove={(e) => handleMove(e.touches[0].clientX)}
        onTouchEnd={handleEnd} onTouchCancel={handleEnd}>
        <button type="button" className="lib-item-open lib-item-open-mobile" onClick={handleTap}>
          <span className={`lib-status-dot lib-status-${kind === "idle" ? "ready" : kind}`} aria-hidden />
          <span className="lib-item-body">
            <span className="lib-item-name">{job.fileName || "Untitled"}</span>
            <span className="lib-item-meta">{statusLabel(job.status)} · {formatDateTime(job.createdAt)}</span>
          </span>
        </button>
      </div>
    </div>
  );
}

export function MyAudiosPage({ onNew, onOpen }: Props) {
  const { jobs, loading, error, refresh } = useJobsLibrary();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameBusy, setRenameBusy] = useState(false);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const list = jobs.filter((j) => {
      const matchFilter = filter === "all" || statusKind(j.status) === filter;
      const q = query.trim().toLowerCase();
      return matchFilter && (!q || j.fileName.toLowerCase().includes(q) || j.jobId.toLowerCase().includes(q));
    });
    return [...list].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  }, [jobs, filter, query]);

  const readyCount = useMemo(() => jobs.filter((j) => statusKind(j.status) === "ready").length, [jobs]);

  const itemProps = (job: JobListItem) => ({
    job,
    editing: renamingId === job.jobId,
    editName: renameValue,
    renameBusy,
    deleting: deletingId === job.jobId,
    onOpen: () => onOpen(job),
    onRenameStart: () => { setOpenSwipeId(null); setRenamingId(job.jobId); setRenameValue(job.fileName || ""); },
    onRenameChange: setRenameValue,
    onRenameSave: () => void saveRename(),
    onRenameCancel: () => { setRenamingId(null); setRenameValue(""); },
    onDelete: () => void handleDelete(job),
  });

  const saveRename = async () => {
    if (!renamingId || !renameValue.trim()) return;
    setRenameBusy(true);
    try {
      await renameJob(renamingId, renameValue.trim());
      setRenamingId(null);
      setRenameValue("");
      await refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
    } finally {
      setRenameBusy(false);
    }
  };

  const handleDelete = async (job: JobListItem) => {
    if (!window.confirm(`Delete "${job.fileName || "Untitled"}"?`)) return;
    setDeletingId(job.jobId);
    setOpenSwipeId(null);
    try {
      await deleteJob(job.jobId);
      await refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
    } finally {
      setDeletingId(null);
    }
  };

  const subline = loading
    ? "Loading…"
    : jobs.length
      ? `${jobs.length} capture${jobs.length === 1 ? "" : "s"} · ${readyCount} ready to open`
      : "Use New capture in the sidebar to get started";

  return (
    <div className="lib-page dash-page-wide" onClick={() => setOpenSwipeId(null)}>
      <header className="lib-header">
        <div>
          <h1 className="lib-header-title">Library</h1>
          <p className="lib-header-sub">{subline}</p>
        </div>
      </header>

      <div className="lib-pipeline hide-mobile" aria-hidden>
        {PIPELINE.map((step, i) => (
          <span key={step} className="lib-pipeline-step">
            {i > 0 && <span className="lib-pipeline-line" />}
            <span className="lib-pipeline-label">{step}</span>
          </span>
        ))}
      </div>

      <div className="lib-panel">
      <div className="lib-toolbar">
        <input
          type="search"
          className="lib-search"
          placeholder="Search captures…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {jobs.length > 0 && (
          <div className="lib-filters filter-scroll">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className={`lib-filter ${filter === f.id ? "active" : ""}`} onClick={() => setFilter(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className={`lib-list hide-mobile${filtered.length ? " lib-list-has-items" : ""}`} role="list">
        {loading && <div className="lib-list-state"><div className="loader-ring" /><p>Loading captures…</p></div>}
        {!loading && filtered.length === 0 && (
          <div className="lib-list-state">
            <p>{jobs.length ? "No captures match your search." : "No captures yet."}</p>
            {!jobs.length && <p className="lib-list-state-hint">Click <strong>New capture</strong> in the sidebar to upload or record audio.</p>}
          </div>
        )}
        {filtered.map((j) => (
          <CaptureListItem key={j.jobId} {...itemProps(j)} />
        ))}
      </div>
      </div>

      <div className="audio-list-mobile">
        {loading && <p className="lib-list-state">Loading…</p>}
        {!loading && filtered.length === 0 && (
          <div className="lib-list-state">
            <p>{jobs.length ? "No captures match your search." : "No captures yet."}</p>
            {!jobs.length && <button type="button" className="btn btn-primary" onClick={onNew}>New capture</button>}
          </div>
        )}
        {filtered.length > 0 && <p className="swipe-hint">Swipe left to rename or delete</p>}
        {filtered.map((j) => (
          <SwipeRow
            key={j.jobId}
            {...itemProps(j)}
            open={openSwipeId === j.jobId}
            onOpenChange={(o) => setOpenSwipeId(o ? j.jobId : null)}
          />
        ))}
      </div>
    </div>
  );
}
