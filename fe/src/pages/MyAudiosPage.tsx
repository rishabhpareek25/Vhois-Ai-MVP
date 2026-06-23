import { useEffect, useMemo, useRef, useState } from "react";
import { deleteJob, renameJob, startJob } from "../api/client";
import { CaptureListItem } from "../components/library/CaptureListItem";
import { LibFilterSelect } from "../components/library/LibFilterSelect";
import { IconCalendar, IconFilter, IconGlobe, IconPencil, IconRefresh, IconSort, IconTrash } from "../components/icons/Icons";
import { LANGUAGES } from "../constants";
import { ToastHost } from "../components/ToastHost";
import { useJobsLibrary } from "../hooks/useJobsLibrary";
import { useToast } from "../hooks/useToast";
import type { JobListItem } from "../types";
import { formatDateTime } from "../utils/audio";
import { statusLabel } from "../utils/helpers";

type Props = { onNew: () => void; onOpen: (job: JobListItem) => void };
type Filter = "all" | "processing" | "ready" | "failed";
type PeriodKey = "all" | "24h" | "7d" | "30d" | "90d";
type SortKey = "newest" | "oldest" | "name-asc" | "name-desc";

const STATUS_OPTIONS: { id: Filter; label: string }[] = [
  { id: "all", label: "All statuses" },
  { id: "ready", label: "Ready" },
  { id: "processing", label: "Processing" },
  { id: "failed", label: "Failed" },
];

const PERIOD_OPTIONS: { id: PeriodKey; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "24h", label: "Last 24 hours" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 3 months" },
];

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "name-asc", label: "Name A–Z" },
  { id: "name-desc", label: "Name Z–A" },
];

const PERIOD_MS: Record<Exclude<PeriodKey, "all">, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  "90d": 90 * 24 * 60 * 60 * 1000,
};

const PIPELINE = ["Capture", "Transcript", "Intelligence", "Export"];

function statusKind(s: string): Filter | "idle" {
  if (s === "FAILED") return "failed";
  if (s === "TRANSCRIPT_READY" || s === "MOM_READY") return "ready";
  if (s.includes("PROCESSING") || s === "UPLOADING" || s === "STARTING") return "processing";
  return "idle";
}

function matchesPeriod(createdAt: string | undefined, period: PeriodKey): boolean {
  if (period === "all") return true;
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return created >= Date.now() - PERIOD_MS[period];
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
  retrying, onRetry,
}: {
  job: JobListItem; open: boolean; editing: boolean; editName: string; renameBusy: boolean;
  onOpenChange: (o: boolean) => void; onOpen: () => void; onDelete: () => void;
  onRenameStart: () => void; onRenameChange: (v: string) => void;
  onRenameSave: () => void; onRenameCancel: () => void; deleting: boolean;
  retrying?: boolean; onRetry?: () => void;
}) {
  const kind = statusKind(job.status);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touch = useRef({ x: 0, base: 0 });
  const actionCount = (onRetry ? 1 : 0) + 2;
  const swipeWidth = actionCount * 52;

  useEffect(() => { if (!open) setOffset(0); }, [open]);

  if (editing) {
    return (
      <div className="swipe-item rename-item">
        <RenameForm value={editName} busy={renameBusy} onChange={onRenameChange} onSave={onRenameSave} onCancel={onRenameCancel} />
      </div>
    );
  }

  const handleStart = (x: number) => { touch.current = { x, base: open ? -swipeWidth : offset }; setDragging(true); };
  const handleMove = (x: number) => { if (dragging) setOffset(Math.min(0, Math.max(-swipeWidth, touch.current.base + (x - touch.current.x)))); };
  const handleEnd = () => {
    setDragging(false);
    setOffset((cur) => { const next = cur < -swipeWidth / 2 ? -swipeWidth : 0; onOpenChange(next < 0); return next; });
  };
  const handleTap = () => { if (offset < 0 || open) { setOffset(0); onOpenChange(false); return; } onOpen(); };

  return (
    <div className="swipe-item">
      <div className="swipe-item-action lib-swipe-actions">
        {onRetry && (
          <button type="button" className="lib-swipe-btn retry" disabled={retrying} onClick={(e) => { e.stopPropagation(); onRetry(); onOpenChange(false); }} aria-label="Retry">
            <IconRefresh size={16} />
          </button>
        )}
        <button type="button" className="lib-swipe-btn" onClick={(e) => { e.stopPropagation(); onRenameStart(); onOpenChange(false); }} aria-label="Rename">
          <IconPencil size={16} />
        </button>
        <button type="button" className="lib-swipe-btn danger" disabled={deleting} onClick={(e) => { e.stopPropagation(); onDelete(); }} aria-label="Delete">
          <IconTrash size={16} />
        </button>
      </div>
      <div className={`swipe-item-panel${dragging ? " dragging" : ""}`} style={{ transform: `translateX(${open ? -swipeWidth : offset}px)` }}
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
  const { toasts, dismiss, success: showSuccess, error: showError } = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [langFilter, setLangFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameBusy, setRenameBusy] = useState(false);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const langOptions = useMemo(() => {
    const codes = new Set(jobs.map((j) => j.language).filter(Boolean));
    return LANGUAGES.filter((l) => codes.has(l.code));
  }, [jobs]);

  const statusCounts = useMemo(() => {
    const counts = { all: jobs.length, ready: 0, processing: 0, failed: 0 };
    for (const job of jobs) {
      const kind = statusKind(job.status);
      if (kind === "ready" || kind === "processing" || kind === "failed") counts[kind]++;
    }
    return counts;
  }, [jobs]);

  const filtered = useMemo(() => {
    const list = jobs.filter((j) => {
      const matchFilter = filter === "all" || statusKind(j.status) === filter;
      const matchLang = langFilter === "all" || j.language === langFilter;
      const matchPeriod = matchesPeriod(j.createdAt, period);
      const q = query.trim().toLowerCase();
      return matchFilter && matchLang && matchPeriod && (!q || j.fileName.toLowerCase().includes(q) || j.jobId.toLowerCase().includes(q));
    });
    return [...list].sort((a, b) => {
      if (sort === "newest") return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
      if (sort === "oldest") return (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
      const na = (a.fileName || "").toLowerCase();
      const nb = (b.fileName || "").toLowerCase();
      if (sort === "name-asc") return na.localeCompare(nb);
      return nb.localeCompare(na);
    });
  }, [jobs, filter, langFilter, period, query, sort]);

  const readyCount = useMemo(() => jobs.filter((j) => statusKind(j.status) === "ready").length, [jobs]);

  const itemProps = (job: JobListItem) => ({
    job,
    editing: renamingId === job.jobId,
    editName: renameValue,
    renameBusy,
    deleting: deletingId === job.jobId,
    retrying: retryingId === job.jobId,
    onOpen: () => onOpen(job),
    onRenameStart: () => { setOpenSwipeId(null); setRenamingId(job.jobId); setRenameValue(job.fileName || ""); },
    onRenameChange: setRenameValue,
    onRenameSave: () => void saveRename(),
    onRenameCancel: () => { setRenamingId(null); setRenameValue(""); },
    onDelete: () => void handleDelete(job),
    onRetry: job.status === "FAILED" ? () => void handleRetry(job) : undefined,
  });

  const saveRename = async () => {
    if (!renamingId || !renameValue.trim()) return;
    setRenameBusy(true);
    try {
      await renameJob(renamingId, renameValue.trim());
      setRenamingId(null);
      setRenameValue("");
      await refresh();
      showSuccess("Capture renamed");
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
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
      showSuccess(`Deleted — ${job.fileName || "capture"}`);
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
    } finally {
      setDeletingId(null);
    }
  };

  const handleRetry = async (job: JobListItem) => {
    if (job.status !== "FAILED") {
      alert("This capture was never uploaded. Please delete it and record or upload again.");
      return;
    }
    setRetryingId(job.jobId);
    try {
      await startJob(job.jobId);
      await refresh();
      showSuccess(`Retry started — ${job.fileName || "capture"}`);
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
    } finally {
      setRetryingId(null);
    }
  };

  const subline = loading
    ? "Loading…"
    : jobs.length
      ? `${jobs.length} capture${jobs.length === 1 ? "" : "s"} · ${readyCount} ready · ${filtered.length} shown`
      : "Use New capture in the sidebar to get started";

  return (
    <div className="lib-page dash-page-wide" onClick={() => setOpenSwipeId(null)}>
      <ToastHost toasts={toasts} onDismiss={dismiss} />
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
        <div className="lib-toolbar lib-toolbar-pro">
          <label className="lib-field-select lib-field-search">
            <span className="lib-field-select-label">Search</span>
            <input
              type="search"
              className="lib-search-field"
              placeholder="Name or ID…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search by name or ID"
            />
          </label>
          {jobs.length > 0 && (
            <div className="lib-toolbar-row">
              <div className="lib-toolbar-controls">
                <LibFilterSelect
                  label="Status"
                  icon={<IconFilter size={14} className="lib-select-icon" aria-hidden />}
                  value={filter}
                  ariaLabel="Filter by status"
                  onChange={(v) => setFilter(v as Filter)}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                      {opt.id === "all" ? ` (${statusCounts.all})` : ` (${statusCounts[opt.id]})`}
                    </option>
                  ))}
                </LibFilterSelect>

                <LibFilterSelect
                  label="Period"
                  icon={<IconCalendar size={14} className="lib-select-icon" aria-hidden />}
                  value={period}
                  ariaLabel="Filter by time period"
                  onChange={(v) => setPeriod(v as PeriodKey)}
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </LibFilterSelect>

                {langOptions.length > 1 && (
                  <LibFilterSelect
                    label="Language"
                    icon={<IconGlobe size={14} className="lib-select-icon" aria-hidden />}
                    value={langFilter}
                    ariaLabel="Filter by language"
                    onChange={setLangFilter}
                  >
                    <option value="all">All languages</option>
                    {langOptions.map((l) => (
                      <option key={l.code} value={l.code}>{l.label}</option>
                    ))}
                  </LibFilterSelect>
                )}

                <LibFilterSelect
                  label="Sort"
                  icon={<IconSort size={14} className="lib-select-icon" aria-hidden />}
                  value={sort}
                  ariaLabel="Sort captures"
                  onChange={(v) => setSort(v as SortKey)}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </LibFilterSelect>
              </div>
            </div>
          )}
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className={`lib-list hide-mobile${filtered.length ? " lib-list-has-items" : ""}`} role="list">
          {loading && <div className="lib-list-state"><div className="loader-ring" /><p>Loading captures…</p></div>}
          {!loading && filtered.length === 0 && (
            <div className="lib-list-state">
              <p>{jobs.length ? "No captures match your filters." : "No captures yet."}</p>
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
            <p>{jobs.length ? "No captures match your filters." : "No captures yet."}</p>
            {!jobs.length && <button type="button" className="btn btn-primary" onClick={onNew}>New capture</button>}
          </div>
        )}
        {filtered.length > 0 && <p className="swipe-hint">Swipe left for actions</p>}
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
