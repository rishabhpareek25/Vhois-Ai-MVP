import type { GeneratedMinutes } from "../types/minutes";
import type { ExportFormatKey } from "../types/export";
import { DEFAULT_EXPORT_OPTIONS } from "../types/export";
import { downloadFormattedContent } from "./exportDownload";
import { downloadFile } from "./export";

export function buildMinutesMarkdown(minutes: GeneratedMinutes): string {
  const lines: string[] = [];
  if (minutes.title) lines.push(`# ${minutes.title}`, "");
  lines.push("## Summary", minutes.summary || "—", "");
  if (minutes.keyDiscussionPoints.length) {
    lines.push("## Key Discussion Points", ...minutes.keyDiscussionPoints.map((p) => `- ${p}`), "");
  }
  if (minutes.decisions.length) {
    lines.push("## Decisions Made", ...minutes.decisions.map((p) => `- ${p}`), "");
  }
  if (minutes.actionItems.length) {
    lines.push("## Action Items", "| Action | Owner | Due |", "| --- | --- | --- |");
    for (const a of minutes.actionItems) {
      lines.push(`| ${a.text} | ${a.owner ?? "—"} | ${a.dueDate ?? "—"} |`);
    }
    lines.push("");
  }
  if (minutes.risksAndFollowUps.length) {
    lines.push("## Risks / Follow-ups", ...minutes.risksAndFollowUps.map((p) => `- ${p}`), "");
  }
  if (minutes.whatsappSummary) lines.push("## WhatsApp Summary", minutes.whatsappSummary, "");
  if (minutes.emailDraft) lines.push("## Email Draft", minutes.emailDraft, "");
  if (minutes.pressNote) lines.push("## Press Note", minutes.pressNote, "");
  for (const section of minutes.customSections) {
    lines.push(`## ${section.title}`, "");
    if (section.prompt) lines.push(`*Prompt: ${section.prompt}*`, "");
    lines.push(section.content, "");
  }
  return lines.join("\n");
}

export function buildWhatsAppSummary(minutes: GeneratedMinutes): string {
  return minutes.whatsappSummary ?? minutes.summary;
}

export function buildEmailDraft(minutes: GeneratedMinutes): string {
  return minutes.emailDraft ?? buildMinutesMarkdown(minutes);
}

export function buildPressNote(minutes: GeneratedMinutes): string {
  return minutes.pressNote ?? minutes.summary;
}

export function copyMinutesText(minutes: GeneratedMinutes): Promise<void> {
  return navigator.clipboard.writeText(buildMinutesMarkdown(minutes));
}

export type ExportFormat = "pdf" | "docx" | "txt" | "md";

export async function exportMinutes(minutes: GeneratedMinutes, format: ExportFormat, baseName: string) {
  const md = buildMinutesMarkdown(minutes);
  const safe = (baseName.replace(/\.[^.]+$/, "") || "minutes").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const filename = `vhois-minutes-${safe}`;
  if (format === "md") {
    downloadFile(md, `${filename}.md`, "text/markdown");
    return;
  }
  await downloadFormattedContent(format as ExportFormatKey, filename, md, DEFAULT_EXPORT_OPTIONS);
}

export function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
