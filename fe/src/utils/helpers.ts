import type { TranscriptSegment } from "../types";

export const TERMINAL_STATUSES = new Set(["TRANSCRIPT_READY", "MOM_READY", "FAILED"]);
export const PROCESSING_STATUSES = new Set([
  "UPLOADING",
  "STARTING",
  "PROCESSING_TRANSCRIPTION",
  "UPLOAD_URL_CREATED",
]);

export function extractUniqueSpeakers(segments: TranscriptSegment[]): string[] {
  const seen = new Set<string>();
  return segments.reduce<string[]>((acc, seg) => {
    if (seg.speaker && !seen.has(seg.speaker)) {
      seen.add(seg.speaker);
      acc.push(seg.speaker);
    }
    return acc;
  }, []);
}

export function speakerClass(speakerId: string): string {
  const n = parseInt(speakerId.replace(/\D/g, ""), 10);
  return `s${(n || 0) % 4}`;
}

export function statusBadgeClass(s: string): string {
  if (PROCESSING_STATUSES.has(s) || s === "PROCESSING_TRANSCRIPTION") return "processing";
  if (s === "TRANSCRIPT_READY" || s === "MOM_READY") return "ready";
  if (s === "FAILED") return "failed";
  return "idle";
}

export function statusLabel(s: string): string {
  return s.replace(/_/g, " ");
}

export function langLabel(code: string): string {
  return code.toUpperCase();
}
