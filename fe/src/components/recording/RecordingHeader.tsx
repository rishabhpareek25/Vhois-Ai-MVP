import { IconDownload, IconMore, IconTrash } from "../icons/Icons";
import { statusBadgeClass, statusLabel } from "../../utils/helpers";
import { formatDuration } from "../../utils/time";

type Props = {
  title: string;
  language?: string;
  status: string;
  duration?: number;
  speakerCount?: number;
  segmentCount?: number;
  progressMessage?: string;
  isMobile?: boolean;
  onDelete: () => void;
  onExport?: () => void;
  onRetry?: () => void;
  retrying?: boolean;
  onBack?: () => void;
};

export function RecordingHeader({
  title,
  language,
  status,
  duration,
  speakerCount,
  segmentCount,
  progressMessage,
  isMobile,
  onDelete,
  onExport,
  onRetry,
  retrying,
  onBack,
}: Props) {
  return (
    <header className="rec-header">
      <div className="rec-header-main">
        {onBack && !isMobile && (
          <button type="button" className="rec-header-back" onClick={onBack}>
            ← Library
          </button>
        )}
        <div className="rec-header-title-row">
          <h1 className="rec-header-title" title={title}>
            {title}
          </h1>
          {!isMobile && (
            <div className="rec-header-actions">
              {onExport && (
                <button type="button" className="rec-header-btn" onClick={onExport} aria-label="Export">
                  <IconDownload size={16} />
                  <span>Export</span>
                </button>
              )}
              {onRetry && (
                <button type="button" className="rec-header-btn" disabled={retrying} onClick={onRetry} aria-label="Retry transcription">
                  <span>{retrying ? "Retrying…" : "Retry"}</span>
                </button>
              )}
              <button type="button" className="rec-header-btn rec-header-btn-danger" onClick={onDelete} aria-label="Delete recording">
                <IconTrash size={16} />
                <span>Delete</span>
              </button>
            </div>
          )}
          {isMobile && (
            <details className="rec-header-menu">
              <summary className="rec-header-menu-trigger" aria-label="More actions">
                <IconMore size={18} />
              </summary>
              <div className="rec-header-menu-pop">
                {onExport && (
                  <button type="button" onClick={onExport}>
                    Export
                  </button>
                )}
                {onRetry && (
                  <button type="button" disabled={retrying} onClick={onRetry}>
                    {retrying ? "Retrying…" : "Retry"}
                  </button>
                )}
                <button type="button" className="danger" onClick={onDelete}>
                  Delete
                </button>
              </div>
            </details>
          )}
        </div>
        <div className="rec-header-meta">
          {language && <span className="rec-lang-chip">{language.toUpperCase()}</span>}
          <span className={`status-badge ${statusBadgeClass(status)}`}>{statusLabel(status)}</span>
          {!isMobile && duration != null && duration > 0 && (
            <span className="rec-meta-item">{formatDuration(duration)}</span>
          )}
          {!isMobile && speakerCount != null && speakerCount > 0 && (
            <span className="rec-meta-item">{speakerCount} speakers</span>
          )}
          {!isMobile && segmentCount != null && segmentCount > 0 && (
            <span className="rec-meta-item">{segmentCount} segments</span>
          )}
        </div>
        {progressMessage && <p className="rec-header-progress">{progressMessage}</p>}
      </div>
    </header>
  );
}
