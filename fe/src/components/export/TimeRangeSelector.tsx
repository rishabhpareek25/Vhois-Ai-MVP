import type { ExportTimeRange } from "../../types/export";
import { formatTime } from "../../utils/time";

export type TimeRangePreset = "full" | "first5" | "last5" | "custom";

type Props = {
  duration: number;
  range: ExportTimeRange;
  preset: TimeRangePreset;
  onPresetChange: (preset: TimeRangePreset) => void;
  onRangeChange: (range: ExportTimeRange) => void;
};

export function TimeRangeSelector({ duration, range, preset, onPresetChange, onRangeChange }: Props) {
  const label = `${formatTime(range.start)} - ${formatTime(range.end)}`;

  return (
    <div className="exp-time-range">
      <label className="exp-time-label" htmlFor="exp-time-preset">Time range</label>
      <select
        id="exp-time-preset"
        className="exp-time-select"
        value={preset}
        onChange={(e) => onPresetChange(e.target.value as TimeRangePreset)}
      >
        <option value="full">Full recording ({formatTime(duration)})</option>
        <option value="first5">First 5 minutes</option>
        <option value="last5">Last 5 minutes</option>
        <option value="custom">Custom range</option>
      </select>
      {preset === "custom" && (
        <div className="exp-time-custom">
          <input
            type="number"
            min={0}
            max={duration}
            step={1}
            value={Math.floor(range.start)}
            aria-label="Start seconds"
            onChange={(e) => onRangeChange({ ...range, start: Math.min(Number(e.target.value), range.end) })}
          />
          <span>to</span>
          <input
            type="number"
            min={0}
            max={duration}
            step={1}
            value={Math.floor(range.end)}
            aria-label="End seconds"
            onChange={(e) => onRangeChange({ ...range, end: Math.max(Number(e.target.value), range.start) })}
          />
        </div>
      )}
      <span className="exp-time-value">{label}</span>
    </div>
  );
}
