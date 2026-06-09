import type { ExportFormatKey, ExportPayload, PreviewContent } from "../types/export";
import {
  buildCsvExport,
  buildJsonExport,
  buildMarkdownExport,
  formatRecordingDate,
} from "./exportBuilders";
import { markdownToPlainText } from "./markdownRender";
import { formatDuration } from "./time";

const LINES_PER_PAGE = 38;
const PREVIEW_TRANSCRIPT_LIMIT = 20;

function paginateDocument(text: string): string[] {
  const lines = text.split("\n");
  const pages: string[] = [];
  for (let i = 0; i < lines.length; i += LINES_PER_PAGE) {
    pages.push(lines.slice(i, i + LINES_PER_PAGE).join("\n"));
  }
  return pages.length ? pages : [""];
}

function stripPreviewHeaderDuplicates(md: string, payload: ExportPayload): string {
  let result = md.replace(/^#\s+Vhois\.ai Export\s*\n+/m, "");
  const title = payload.minutes?.title || payload.recording.name;
  if (title) {
    const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(`^#\\s+${escaped}\\s*\\n+`, "m"), "");
  }
  return result.trimStart();
}

function applyPreviewTranscriptLimits(md: string, payload: ExportPayload): string {
  const limitSection = (heading: string) => {
    const lines = md.split("\n");
    const idx = lines.findIndex((l) => l === heading);
    if (idx < 0) return;
    const before = lines.slice(0, idx + 1);
    const after = lines.slice(idx + 1);
    const segLines = after.filter((l) => l.trim());
    const limited = segLines.slice(0, PREVIEW_TRANSCRIPT_LIMIT * 2);
    if (segLines.length > limited.length) {
      limited.push("", `Preview showing first ${PREVIEW_TRANSCRIPT_LIMIT} transcript segments. Full export includes all selected data.`);
    }
    md = [...before, ...limited].join("\n");
  };
  if (payload.selectedData.includes("transcript")) limitSection("## Transcript");
  if (payload.selectedData.includes("transcript_formatted")) limitSection("## Formatted Transcript");
  return md;
}

function buildPreviewMarkdown(payload: ExportPayload): string {
  let md = buildMarkdownExport(payload);
  md = stripPreviewHeaderDuplicates(md, payload);
  md = applyPreviewTranscriptLimits(md, payload);
  return md;
}

function buildDocumentText(payload: ExportPayload): string {
  return buildPreviewMarkdown(payload);
}

function parseCsvSections(csv: string): PreviewContent & { kind: "csv" } {
  const sections: { title: string; headers: string[]; rows: string[][] }[] = [];
  const blocks = csv.split(/\n\n+/).filter(Boolean);
  for (const block of blocks) {
    const lines = block.split("\n").filter(Boolean);
    if (lines.length < 2) continue;
    const title = lines[0];
    const headers = lines[1].split(",");
    const rows = lines.slice(2, 22).map((l) => l.split(",").map((c) => c.replace(/^"|"$/g, "")));
    sections.push({ title, headers, rows });
  }
  const first = sections[0];
  return {
    kind: "csv",
    headers: first?.headers ?? [],
    rows: first?.rows ?? [],
    sections,
  };
}

export function buildPreviewContent(payload: ExportPayload | null, format: ExportFormatKey): PreviewContent {
  if (!payload || payload.selectedData.length === 0) {
    return { kind: "empty", message: "Select at least one data section to preview your export." };
  }

  if (format === "json") {
    const content = buildJsonExport(payload);
    const truncated = content.length > 12000 ? `${content.slice(0, 12000)}\n\n… preview truncated. Download for full JSON.` : content;
    return { kind: "json", content: truncated };
  }

  if (format === "csv") {
    return parseCsvSections(buildCsvExport(payload));
  }

  const isPlainText = format === "txt";
  const docText = isPlainText
    ? markdownToPlainText(buildPreviewMarkdown(payload))
    : buildDocumentText(payload);

  const title = payload.minutes?.title || payload.recording.name;
  const pages = paginateDocument(docText);

  return {
    kind: "document",
    pages,
    title,
    variant: isPlainText ? "plaintext" : "markdown",
  };
}

export function getPreviewHeaderMeta(payload: ExportPayload): string[] {
  const r = payload.recording;
  return [
    r.name,
    `Date: ${formatRecordingDate(r.createdAt)}`,
    `Duration: ${formatDuration(r.duration)}`,
    `Language: ${r.language ?? "English"}`,
    `Total Speakers: ${payload.speakers.length}`,
  ];
}
