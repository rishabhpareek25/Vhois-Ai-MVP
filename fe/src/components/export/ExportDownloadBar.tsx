import { getDownloadLabel } from "../../utils/exportDownload";
import type { ExportFormatKey } from "../../types/export";
import { TimeRangeSelector, type TimeRangePreset } from "./TimeRangeSelector";
import type { ExportTimeRange } from "../../types/export";

type Props = {
  format: ExportFormatKey;
  duration: number;
  timeRange: ExportTimeRange;
  timePreset: TimeRangePreset;
  exporting: boolean;
  canExport: boolean;
  onPresetChange: (p: TimeRangePreset) => void;
  onRangeChange: (r: ExportTimeRange) => void;
  onDownload: () => void;
  onCopyLink: () => void;
};

export function ExportDownloadBar({
  format,
  duration,
  timeRange,
  timePreset,
  exporting,
  canExport,
  onPresetChange,
  onRangeChange,
  onDownload,
  onCopyLink,
}: Props) {
  return (
    <div className="exp-download-bar">
      <TimeRangeSelector
        duration={duration}
        range={timeRange}
        preset={timePreset}
        onPresetChange={onPresetChange}
        onRangeChange={onRangeChange}
      />
      <div className="exp-download-actions">
        <button
          type="button"
          className="exp-btn-primary"
          disabled={!canExport || exporting}
          onClick={onDownload}
        >
          {exporting ? "Preparing export…" : getDownloadLabel(format)}
        </button>
        <button type="button" className="exp-btn-secondary" onClick={onCopyLink}>
          Copy link
        </button>
      </div>
      <p className="exp-security-note">Export is secured and only accessible to you.</p>
    </div>
  );
}
