/** Format seconds as MM:SS or HH:MM:SS for long audio */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  if (ms > 0 && seconds < 60) {
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms).padStart(3, "0").slice(0, 3)}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Compact duration label */
export function formatDuration(seconds: number): string {
  return formatTime(seconds);
}

/** Range label for regions */
export function formatTimeRange(start: number, end: number): string {
  return `${formatTime(start)} → ${formatTime(end)}`;
}
