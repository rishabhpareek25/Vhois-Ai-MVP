import { useMemo } from "react";
import { WaveformBars } from "../components/effects/WaveformBars";
import { IconChevronRight } from "../components/icons/Icons";
import type { JobListItem } from "../types";
import { statusLabel } from "../utils/helpers";

type Props = {
  job: JobListItem;
  onClick: () => void;
  index: number;
};

export function AudioCard({ job, onClick, index }: Props) {
  const isProcessing = job.status.includes("PROCESSING") || job.status === "UPLOADING" || job.status === "STARTING";
  const isFailed = job.status === "FAILED";
  const isReady = job.status === "TRANSCRIPT_READY" || job.status === "MOM_READY";

  const stateClass = useMemo(() => {
    if (isFailed) return "failed";
    if (isProcessing) return "processing";
    if (isReady) return "ready";
    return "idle";
  }, [isFailed, isProcessing, isReady]);

  return (
    <article
      className={`audio-card audio-card-${stateClass}`}
      style={{ animationDelay: `${index * 0.05}s` }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
    >
      <div className="audio-card-glow" />
      <div className="audio-card-top">
        <span className="audio-card-index">#{String(index + 1).padStart(2, "0")}</span>
        <span className={`job-status-pill ${job.status}`}>{statusLabel(job.status)}</span>
      </div>
      <WaveformBars active={isProcessing} />
      <h3 className="audio-card-title">{job.fileName || "Untitled capture"}</h3>
      <div className="audio-card-meta">
        <span>{job.language.toUpperCase()}</span>
        {job.createdAt && <span>{new Date(job.createdAt).toLocaleString()}</span>}
      </div>
      <div className="audio-card-foot">
        <span className="audio-card-cta btn-with-icon">
          {isProcessing ? "Processing…" : isFailed ? <>View error <IconChevronRight size={12} /></> : <>Open workspace <IconChevronRight size={12} /></>}
        </span>
      </div>
    </article>
  );
}
