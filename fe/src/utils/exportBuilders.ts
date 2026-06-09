import type { MomContent } from "../types";
import type { GeneratedInsights } from "../types/insights";
import type { ExportDataKey, ExportOptions, ExportPayload, ExportTimeRange } from "../types/export";
import type { Recording, Speaker, TranscriptSegment } from "../types/recording";
import { markdownToPlainText } from "./markdownRender";
import { formatDuration, formatTime } from "./time";

function speakerName(
  seg: TranscriptSegment,
  speakers: Speaker[],
  options: ExportOptions,
  indexMap: Map<string, number>
): string {
  if (options.anonymizeSpeakers) {
    const idx = indexMap.get(seg.speakerId) ?? 1;
    return `Speaker ${idx}`;
  }
  if (options.includeSpeakerNames) {
    const sp = speakers.find((s) => s.id === seg.speakerId);
    return sp?.displayName || seg.speakerLabel || seg.speakerId;
  }
  return seg.speakerId;
}

function buildSpeakerIndexMap(segments: TranscriptSegment[]): Map<string, number> {
  const map = new Map<string, number>();
  let i = 1;
  for (const s of segments) {
    if (!map.has(s.speakerId)) {
      map.set(s.speakerId, i++);
    }
  }
  return map;
}

export function filterSegmentsByRange(segments: TranscriptSegment[], range: ExportTimeRange): TranscriptSegment[] {
  return segments.filter((s) => s.end >= range.start && s.start <= range.end);
}

export function mergeSegments(segments: TranscriptSegment[]): TranscriptSegment[] {
  if (!segments.length) return [];
  const out: TranscriptSegment[] = [{ ...segments[0] }];
  for (let i = 1; i < segments.length; i++) {
    const prev = out[out.length - 1];
    const cur = segments[i];
    if (cur.speakerId === prev.speakerId) {
      prev.text = `${prev.text} ${cur.text}`.trim();
      prev.end = cur.end;
      prev.endLabel = cur.endLabel;
    } else {
      out.push({ ...cur });
    }
  }
  return out;
}

function momFormatContent(mom: MomContent | null, ...types: string[]): string | null {
  for (const t of types) {
    const f = mom?.formats?.find((x) => x.type === t);
    if (f?.content?.trim()) return f.content.trim();
  }
  return null;
}

function appendRawJsonSection(lines: string[], payload: ExportPayload) {
  if (!payload.selectedData.includes("raw_json") || payload.rawJson == null) return;
  lines.push("## Raw Data (JSON)", "");
  const json = JSON.stringify(payload.rawJson, null, 2);
  const body = json.length > 60000 ? `${json.slice(0, 60000)}\n… truncated in export preview` : json;
  lines.push(body, "");
}

export function buildExportPayload(
  recording: Recording,
  selectedData: ExportDataKey[],
  options: ExportOptions,
  timeRange: ExportTimeRange,
  transcript: TranscriptSegment[],
  speakers: Speaker[],
  minutes: MomContent | null,
  insights: GeneratedInsights | null,
  rawJson: unknown | null
): ExportPayload {
  let segs = filterSegmentsByRange(transcript, timeRange);
  if (options.mergeSameSpeakerSegments) segs = mergeSegments(segs);

  return {
    recording,
    selectedData,
    options,
    timeRange,
    transcript: segs,
    speakers,
    minutes,
    insights,
    rawJson,
    generatedAt: new Date().toISOString(),
  };
}

export function formatRecordingDate(iso?: string): string {
  if (!iso) return new Date().toLocaleString();
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function buildMarkdownExport(payload: ExportPayload): string {
  const { recording, selectedData, options } = payload;
  const lines: string[] = [];
  const indexMap = buildSpeakerIndexMap(payload.transcript);
  const m = payload.minutes;
  const ins = payload.insights;

  if (options.includeBranding) lines.push("# Vhois.ai Export", "");
  lines.push(`# ${m?.title || recording.name}`, "");

  if (selectedData.includes("call_metadata") || options.includeMetadata) {
    lines.push(
      "## Recording Details",
      `- **File:** ${recording.name}`,
      `- **Date:** ${formatRecordingDate(recording.createdAt)}`,
      `- **Duration:** ${formatDuration(recording.duration)}`,
      `- **Language:** ${recording.language ?? "—"}`,
      `- **Speakers:** ${payload.speakers.length}`,
      `- **Time range:** ${formatTime(payload.timeRange.start)} – ${formatTime(payload.timeRange.end)}`,
      ""
    );
  }

  if (selectedData.includes("minutes_summary") && m?.summary) {
    lines.push("## Summary", m.summary, "");
  }
  if (selectedData.includes("key_discussion_points") && m?.key_discussion_points?.length) {
    lines.push("## Key Discussion Points", ...m.key_discussion_points.map((p) => `- ${p}`), "");
  }
  if (selectedData.includes("decisions") && m?.decisions?.length) {
    lines.push("## Decisions Made", ...m.decisions.map((p) => `- ${p}`), "");
  }
  if (selectedData.includes("action_items") && m?.action_items?.length) {
    lines.push("## Action Items", "| Task | Owner | Due | Priority |", "| --- | --- | --- | --- |");
    for (const a of m.action_items) {
      lines.push(`| ${a.task} | ${a.owner || "—"} | ${a.deadline || "—"} | ${a.priority} |`);
    }
    lines.push("");
  }
  if (selectedData.includes("risks_blockers") && m?.risks_or_blockers?.length) {
    lines.push("## Risks & Blockers", ...m.risks_or_blockers.map((p) => `- ${p}`), "");
  }
  if (selectedData.includes("follow_up_questions") && m?.follow_up_questions?.length) {
    lines.push("## Follow-up Questions", ...m.follow_up_questions.map((p) => `- ${p}`), "");
  }
  if (selectedData.includes("meeting_insights") && m?.meeting_insights) {
    const mi = m.meeting_insights;
    lines.push(
      "## Meeting Insights",
      `- Overall sentiment: ${mi.overall_sentiment}`,
      `- Engagement score: ${mi.engagement_score}`,
      `- Risk level: ${mi.risk_level}`,
      ...(mi.behavioral_insights?.map((b) => `- ${b}`) ?? []),
      ""
    );
  }
  if (selectedData.includes("whatsapp_summary")) {
    const c = momFormatContent(m, "bullet_brief", "whatsapp");
    if (c) lines.push("## WhatsApp Summary", c, "");
  }
  if (selectedData.includes("email_recap")) {
    const c = momFormatContent(m, "email_recap", "email");
    if (c) lines.push("## Email Recap", c, "");
  }
  if (selectedData.includes("press_note")) {
    const c = momFormatContent(m, "newspaper", "press");
    if (c) lines.push("## Press Note", c, "");
  }

  if (selectedData.includes("call_insights") && ins) {
    lines.push(
      "## Call Intelligence",
      `- Overall call score: ${ins.overallCallScore}/100`,
      `- Agent performance: ${ins.agentPerformance}/100`,
      `- Customer sentiment: ${ins.customerSentiment}/100`,
      `- Risk index: ${ins.riskEscalationIndex}/100`,
      `- Resolution probability: ${ins.resolutionProbability}%`,
      `- Compliance score: ${ins.complianceScore}%`,
      ""
    );
    if (ins.keyInsights?.length) {
      lines.push("### Key Observations", ...ins.keyInsights.map((k, i) => `${i + 1}. ${k}`), "");
    }
    lines.push("## Manager Summary", ins.managerSummary, "");
    if (ins.nextBestActions?.length) {
      lines.push("## Next Best Actions", ...ins.nextBestActions.map((a) => `- ${a}`), "");
    }
  }
  if (selectedData.includes("sentiment_analysis") && ins?.sentimentTimeline?.length) {
    lines.push("## Sentiment Analysis");
    for (const p of ins.sentimentTimeline) {
      lines.push(`- ${formatTime(p.time)}: Agent ${p.agentSentiment}% / Customer ${p.customerSentiment}%`);
    }
    lines.push("");
  }
  if (selectedData.includes("coaching_opportunities") && ins?.coachingOpportunities?.length) {
    lines.push("## Coaching Opportunities", ...ins.coachingOpportunities.map((c) => `- ${c}`), "");
  }
  if (selectedData.includes("evidence_snippets") && ins?.evidenceSnippets?.length) {
    lines.push("## Evidence Snippets", ...ins.evidenceSnippets.map((e) => `> "${e.quote}" — ${e.speaker} (${e.time})`), "");
  }
  if (selectedData.includes("critical_moments") && ins?.criticalMoments?.length) {
    lines.push("## Critical Moments", "| Time | Event | Severity | Note |", "| --- | --- | --- | --- |");
    for (const cm of ins.criticalMoments) {
      lines.push(`| ${cm.time} | ${cm.event} | ${cm.severity} | ${cm.note} |`);
    }
    lines.push("");
  }

  if (selectedData.includes("speakers") && payload.speakers.length) {
    lines.push("## Speakers");
    for (const sp of payload.speakers) {
      const name = options.anonymizeSpeakers
        ? `Speaker ${indexMap.get(sp.id)}`
        : sp.displayName || sp.label;
      lines.push(`- ${name}: ${sp.segmentCount} segments`);
    }
    lines.push("");
  }

  if (selectedData.includes("transcript_formatted") && payload.transcript.length) {
    lines.push("## Formatted Transcript");
    for (const seg of payload.transcript) {
      const name = speakerName(seg, payload.speakers, options, indexMap);
      lines.push(`**${name}** (${seg.startLabel} – ${seg.endLabel})`, seg.text, "");
    }
  }

  if (selectedData.includes("transcript") && payload.transcript.length) {
    lines.push("## Transcript");
    for (const seg of payload.transcript) {
      const name = speakerName(seg, payload.speakers, options, indexMap);
      const ts = options.includeTimestamps ? `[${seg.startLabel}] ` : "";
      const conf = options.includeConfidenceScores && seg.confidence != null ? ` (${seg.confidence}%)` : "";
      lines.push(`${ts}**${name}**${conf}: ${seg.text}`, "");
    }
  }

  appendRawJsonSection(lines, payload);

  if (options.includeBranding) lines.push("---", "*Exported from Vhois.ai Audio Intelligence*", "");

  const body = lines.join("\n").trim();
  return body || `# ${recording.name}\n\nNo exportable content for selected sections.`;
}

export function buildTextExport(payload: ExportPayload): string {
  return markdownToPlainText(buildMarkdownExport(payload));
}

export function buildJsonExport(payload: ExportPayload): string {
  const { selectedData } = payload;
  const out: Record<string, unknown> = {
    exportedAt: payload.generatedAt,
    recording: {
      id: payload.recording.id,
      name: payload.recording.name,
      language: payload.recording.language,
      duration: payload.recording.duration,
      createdAt: payload.recording.createdAt,
      timeRange: payload.timeRange,
    },
    options: payload.options,
    sections: {},
  };

  const sections = out.sections as Record<string, unknown>;
  if (selectedData.includes("transcript")) sections.transcript = payload.transcript;
  if (selectedData.includes("transcript_formatted")) sections.transcriptFormatted = payload.transcript;
  if (selectedData.includes("speakers")) sections.speakers = payload.speakers;
  if (selectedData.includes("minutes_summary") && payload.minutes) sections.minutesSummary = payload.minutes.summary;
  if (selectedData.includes("key_discussion_points") && payload.minutes) sections.keyDiscussionPoints = payload.minutes.key_discussion_points;
  if (selectedData.includes("decisions") && payload.minutes) sections.decisions = payload.minutes.decisions;
  if (selectedData.includes("action_items") && payload.minutes) sections.actionItems = payload.minutes.action_items;
  if (selectedData.includes("risks_blockers") && payload.minutes) sections.risksBlockers = payload.minutes.risks_or_blockers;
  if (selectedData.includes("follow_up_questions") && payload.minutes) sections.followUpQuestions = payload.minutes.follow_up_questions;
  if (selectedData.includes("meeting_insights") && payload.minutes) sections.meetingInsights = payload.minutes.meeting_insights;
  if (selectedData.includes("call_insights") && payload.insights) sections.callInsights = payload.insights;
  if (selectedData.includes("sentiment_analysis") && payload.insights) sections.sentiment = payload.insights.sentimentTimeline;
  if (selectedData.includes("coaching_opportunities") && payload.insights) sections.coaching = payload.insights.coachingOpportunities;
  if (selectedData.includes("evidence_snippets") && payload.insights) sections.evidence = payload.insights.evidenceSnippets;
  if (selectedData.includes("critical_moments") && payload.insights) sections.criticalMoments = payload.insights.criticalMoments;
  if (selectedData.includes("call_metadata")) sections.metadata = out.recording;
  if (selectedData.includes("raw_json")) sections.raw = payload.rawJson ?? payload;

  return JSON.stringify(out, null, 2);
}

function csvEscape(v: string | number): string {
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsvExport(payload: ExportPayload): string {
  const blocks: string[] = [];
  const { selectedData, options } = payload;
  const indexMap = buildSpeakerIndexMap(payload.transcript);

  if ((selectedData.includes("transcript") || selectedData.includes("transcript_formatted")) && payload.transcript.length) {
    blocks.push("TRANSCRIPT");
    blocks.push("timestamp,speaker,text,start,end");
    for (const seg of payload.transcript) {
      const name = speakerName(seg, payload.speakers, options, indexMap);
      const ts = options.includeTimestamps ? seg.startLabel : "";
      blocks.push(`${csvEscape(ts)},${csvEscape(name)},${csvEscape(seg.text)},${csvEscape(seg.startLabel)},${csvEscape(seg.endLabel)}`);
    }
    blocks.push("");
  }

  if (selectedData.includes("action_items")) {
    const items = payload.minutes?.action_items ?? [];
    if (items.length) {
      blocks.push("ACTION_ITEMS");
      blocks.push("task,owner,deadline,priority");
      for (const a of items) {
        blocks.push(`${csvEscape(a.task)},${csvEscape(a.owner)},${csvEscape(a.deadline ?? "")},${csvEscape(a.priority)}`);
      }
      blocks.push("");
    }
  }

  if (selectedData.includes("sentiment_analysis") && payload.insights) {
    blocks.push("SENTIMENT");
    blocks.push("time,agent_sentiment,customer_sentiment,tension");
    for (const p of payload.insights.sentimentTimeline) {
      blocks.push(`${csvEscape(formatTime(p.time))},${p.agentSentiment},${p.customerSentiment},${p.tension ?? ""}`);
    }
    blocks.push("");
  }

  if (selectedData.includes("speakers") && payload.speakers.length) {
    blocks.push("SPEAKERS");
    blocks.push("speaker_id,display_name,segment_count");
    for (const sp of payload.speakers) {
      blocks.push(`${csvEscape(sp.id)},${csvEscape(sp.displayName ?? sp.label)},${sp.segmentCount}`);
    }
    blocks.push("");
  }

  if (!blocks.length) {
    blocks.push("section,key,value");
    blocks.push(`metadata,file,${csvEscape(payload.recording.name)}`);
    blocks.push(`metadata,duration,${csvEscape(formatDuration(payload.recording.duration))}`);
  }

  return blocks.join("\n");
}

export function buildExportFilename(recording: Recording, format: string): string {
  const base = (recording.name || "recording")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 40);
  const date = new Date().toISOString().slice(0, 10);
  return `vhois-export-${base || "capture"}-${date}.${format}`;
}
