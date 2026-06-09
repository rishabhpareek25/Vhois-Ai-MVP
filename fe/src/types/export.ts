import type { GeneratedInsights } from "./insights";
import type { MomContent } from "../types";
import type { Recording, Speaker, TranscriptSegment } from "./recording";

export type ExportDataKey =
  | "transcript"
  | "transcript_formatted"
  | "speakers"
  | "call_metadata"
  | "raw_json"
  | "minutes_summary"
  | "key_discussion_points"
  | "decisions"
  | "action_items"
  | "risks_blockers"
  | "follow_up_questions"
  | "meeting_insights"
  | "whatsapp_summary"
  | "email_recap"
  | "press_note"
  | "call_insights"
  | "sentiment_analysis"
  | "coaching_opportunities"
  | "evidence_snippets"
  | "critical_moments";

export type ExportFormatKey = "pdf" | "docx" | "txt" | "csv" | "json" | "md";

export type ExportOptions = {
  includeTimestamps: boolean;
  includeSpeakerNames: boolean;
  mergeSameSpeakerSegments: boolean;
  includeConfidenceScores: boolean;
  includeMetadata: boolean;
  includeBranding: boolean;
  includePageNumbers: boolean;
  includeEvidenceSnippets: boolean;
  anonymizeSpeakers: boolean;
};

export type ExportTimeRange = {
  start: number;
  end: number;
};

export type ExportDataAvailability = Record<ExportDataKey, { available: boolean; reason?: string }>;

export type ExportPayload = {
  recording: Recording;
  selectedData: ExportDataKey[];
  options: ExportOptions;
  timeRange: ExportTimeRange;
  transcript: TranscriptSegment[];
  speakers: Speaker[];
  minutes: MomContent | null;
  insights: GeneratedInsights | null;
  rawJson: unknown | null;
  generatedAt: string;
};

export type PreviewContent =
  | { kind: "document"; pages: string[]; title: string; variant: "markdown" | "plaintext" }
  | { kind: "json"; content: string }
  | { kind: "csv"; headers: string[]; rows: string[][]; sections: { title: string; headers: string[]; rows: string[][] }[] }
  | { kind: "empty"; message: string };

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  includeTimestamps: true,
  includeSpeakerNames: true,
  mergeSameSpeakerSegments: false,
  includeConfidenceScores: false,
  includeMetadata: true,
  includeBranding: true,
  includePageNumbers: true,
  includeEvidenceSnippets: true,
  anonymizeSpeakers: false,
};

export type ExportDataCardDef = {
  key: ExportDataKey;
  title: string;
  description: string;
  icon: string;
};

export type ExportFormatCardDef = {
  key: ExportFormatKey;
  title: string;
  description: string;
  icon: string;
  mime: string;
  ext: string;
};

export const EXPORT_FORMAT_CARDS: ExportFormatCardDef[] = [
  { key: "pdf", title: "PDF", description: "Best for reports and sharing", icon: "PDF", mime: "application/pdf", ext: "pdf" },
  { key: "docx", title: "DOCX", description: "Word document editable", icon: "DOC", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" },
  { key: "txt", title: "TXT", description: "Plain text format", icon: "TXT", mime: "text/plain", ext: "txt" },
  { key: "csv", title: "CSV", description: "Structured data spreadsheet", icon: "CSV", mime: "text/csv", ext: "csv" },
  { key: "json", title: "JSON", description: "Raw data format", icon: "JSON", mime: "application/json", ext: "json" },
  { key: "md", title: "MD", description: "Markdown format", icon: "MD", mime: "text/markdown", ext: "md" },
];

export const EXPORT_OPTION_DEFS: {
  key: keyof ExportOptions;
  label: string;
  description: string;
  formats?: ExportFormatKey[];
  requiresData?: ExportDataKey[];
}[] = [
  { key: "includeTimestamps", label: "Include timestamps", description: "Add timestamps to transcript" },
  { key: "includeSpeakerNames", label: "Include speaker names", description: "Use assigned speaker names" },
  { key: "mergeSameSpeakerSegments", label: "Merge same speaker segments", description: "Combine consecutive segments" },
  { key: "includeConfidenceScores", label: "Include confidence scores", description: "Add AI confidence scores" },
  { key: "includeMetadata", label: "Include metadata", description: "Add recording details and processing info" },
  { key: "includeBranding", label: "Include Vhois branding", description: "Add Vhois.ai header/footer" },
  { key: "includePageNumbers", label: "Include page numbers", description: "Useful for PDF/DOCX exports", formats: ["pdf", "docx"] },
  { key: "includeEvidenceSnippets", label: "Include evidence snippets", description: "Add insight evidence quotes", requiresData: ["call_insights", "evidence_snippets"] },
  { key: "anonymizeSpeakers", label: "Anonymize speakers", description: "Replace names with Speaker 1, Speaker 2…" },
];
