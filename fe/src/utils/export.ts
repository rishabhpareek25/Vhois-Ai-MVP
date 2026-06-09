import type { TranscriptSegment } from "../types";

export function copyText(text: string) {
  return navigator.clipboard.writeText(text);
}

export function downloadFile(content: string, filename: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function transcriptToTxt(segments: TranscriptSegment[], title?: string): string {
  const lines = segments.map(
    (s) => `[${s.startLabel}] ${s.displaySpeaker || s.speaker}: ${s.text}`
  );
  return title ? `${title}\n${"─".repeat(40)}\n\n${lines.join("\n\n")}` : lines.join("\n\n");
}

export function transcriptToDocText(segments: TranscriptSegment[], title?: string): string {
  const header = title ? `${title}\n\n` : "";
  const body = segments
    .map((s) => `${s.displaySpeaker || s.speaker} (${s.startLabel} – ${s.endLabel})\n${s.text}`)
    .join("\n\n");
  return header + body;
}

export function jsonPretty(data: unknown): string {
  return JSON.stringify(data, null, 2);
}
