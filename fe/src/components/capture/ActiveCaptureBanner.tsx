import { IconRecord, IconStop, IconUpload } from "../icons/Icons";
import { formatDuration } from "../../utils/audio";
import type { CaptureActivity } from "../../context/CaptureSessionContext";
import type { LiveStreamActivity } from "../../context/LiveStreamActivityContext";

type Props = {
  capture: CaptureActivity;
  liveStream: LiveStreamActivity;
  onOpenCapture: () => void;
  onOpenLiveStream: () => void;
  onStopCapture: () => void;
  onStopLiveStream: () => void;
};

export function ActiveCaptureBanner({
  capture,
  liveStream,
  onOpenCapture,
  onOpenLiveStream,
  onStopCapture,
  onStopLiveStream,
}: Props) {
  const liveActive = liveStream.isStreaming || liveStream.isUploading;
  const captureActive = capture.kind !== "idle";

  if (!liveActive && !captureActive) return null;

  if (liveActive) {
    return (
      <div className="active-capture-banner live" role="status" aria-live="polite">
        <div className="active-capture-banner-glow" aria-hidden />
        <div className="active-capture-banner-inner">
          <div className="active-capture-banner-icon live-pulse">
            <IconRecord size={18} />
          </div>
          <div className="active-capture-banner-body">
            <strong className="active-capture-banner-title">
              {liveStream.isUploading ? "Saving live session…" : "Live stream in progress"}
            </strong>
            <span className="active-capture-banner-sub">
              {liveStream.isStreaming
                ? `${liveStream.eventCount} transcript segments captured · audio is still recording`
                : "Uploading your session recording…"}
            </span>
          </div>
          <div className="active-capture-banner-actions">
            <button type="button" className="active-capture-banner-open" onClick={onOpenLiveStream}>
              Open live studio
            </button>
            {liveStream.isStreaming && (
              <button type="button" className="active-capture-banner-stop" onClick={onStopLiveStream}>
                <IconStop size={14} /> Stop
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const title =
    capture.kind === "recording"
      ? "Recording in progress"
      : capture.kind === "recorded"
        ? "Recording ready to transcribe"
        : capture.kind === "bot"
          ? "Meet bot connecting"
          : "Upload in progress";

  const subtitle =
    capture.kind === "recording"
      ? `${formatDuration(capture.elapsedSec)} elapsed · safe to browse the app`
      : capture.kind === "recorded"
        ? `${formatDuration(capture.durationSec)} captured · return to finish upload`
        : capture.kind === "bot"
          ? capture.message
          : capture.kind === "upload"
            ? capture.message || capture.status.replace(/_/g, " ")
            : "";

  const stopLabel =
    capture.kind === "recording" ? "Stop" : capture.kind === "recorded" ? "Discard" : "Cancel";

  return (
    <div
      className={`active-capture-banner ${capture.kind === "recording" ? "recording" : capture.kind === "upload" ? "upload" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="active-capture-banner-glow" aria-hidden />
      <div className="active-capture-banner-inner">
        <div className={`active-capture-banner-icon ${capture.kind === "recording" ? "live-pulse" : ""}`}>
          {capture.kind === "upload" || capture.kind === "bot" ? (
            <IconUpload size={18} />
          ) : (
            <IconRecord size={18} />
          )}
        </div>
        <div className="active-capture-banner-body">
          <strong className="active-capture-banner-title">{title}</strong>
          <span className="active-capture-banner-sub">{subtitle}</span>
        </div>
        <div className="active-capture-banner-actions">
          <button type="button" className="active-capture-banner-open" onClick={onOpenCapture}>
            {capture.kind === "recorded" ? "Finish & transcribe" : "Open capture"}
          </button>
          <button type="button" className="active-capture-banner-stop" onClick={onStopCapture}>
            {capture.kind === "recording" && <IconStop size={14} />}
            {stopLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
