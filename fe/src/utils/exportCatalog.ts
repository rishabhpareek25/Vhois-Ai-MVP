import type { MomContent } from "../types";
import type { GeneratedInsights } from "../types/insights";
import type { ExportDataCardDef, ExportDataKey } from "../types/export";
import type { Speaker, TranscriptSegment } from "../types/recording";

export type ExportCatalogEntry = ExportDataCardDef & {
  available: boolean;
  reason?: string;
  group: "core" | "mom" | "insights";
};

function hasCallInsights(mom: MomContent | null): boolean {
  const ci = mom?.call_insights;
  return Boolean(ci && typeof ci === "object" && ("overallCallScore" in ci || "agentPerformance" in ci));
}

function getMomFormat(mom: MomContent | null, type: string): string | null {
  const f = mom?.formats?.find((x) => x.type === type);
  return f?.content?.trim() || null;
}

export function buildDynamicExportCatalog(
  segments: TranscriptSegment[],
  speakers: Speaker[],
  mom: MomContent | null,
  callInsights: GeneratedInsights | null,
  rawJson: unknown | null
): ExportCatalogEntry[] {
  const cards: ExportCatalogEntry[] = [];

  cards.push({
    key: "transcript",
    title: "Transcript",
    description: "Segment transcript with timestamps and speaker labels",
    icon: "≡",
    group: "core",
    available: segments.length > 0,
    reason: segments.length ? undefined : "Transcript not ready yet",
  });

  cards.push({
    key: "transcript_formatted",
    title: "Formatted Transcript",
    description: "Readable transcript with speaker blocks and time ranges",
    icon: "¶",
    group: "core",
    available: segments.length > 0,
    reason: segments.length ? undefined : "Transcript not ready yet",
  });

  if (speakers.length > 0) {
    cards.push({
      key: "speakers",
      title: "Speakers",
      description: "Speaker list, segments & time distribution",
      icon: "◎",
      group: "core",
      available: true,
    });
  }

  cards.push({
    key: "call_metadata",
    title: "Call Metadata",
    description: "Recording details, duration, language, date, etc.",
    icon: "ℹ",
    group: "core",
    available: true,
  });

  if (mom?.summary?.trim()) {
    cards.push({
      key: "minutes_summary",
      title: "Minutes Summary",
      description: "AI generated meeting summary",
      icon: "◈",
      group: "mom",
      available: true,
    });
  }

  if (mom?.key_discussion_points?.length) {
    cards.push({
      key: "key_discussion_points",
      title: "Key Discussion Points",
      description: "Main topics discussed in the meeting",
      icon: "◆",
      group: "mom",
      available: true,
    });
  }

  if (mom?.decisions?.length) {
    cards.push({
      key: "decisions",
      title: "Decisions Made",
      description: "Decisions captured from the meeting",
      icon: "✓",
      group: "mom",
      available: true,
    });
  }

  if (mom?.action_items?.length) {
    cards.push({
      key: "action_items",
      title: "Action Items",
      description: "Tasks with owners, due dates & priority",
      icon: "☑",
      group: "mom",
      available: true,
    });
  }

  if (mom?.risks_or_blockers?.length) {
    cards.push({
      key: "risks_blockers",
      title: "Risks & Blockers",
      description: "Risks and blockers identified in the call",
      icon: "⚠",
      group: "mom",
      available: true,
    });
  }

  if (mom?.follow_up_questions?.length) {
    cards.push({
      key: "follow_up_questions",
      title: "Follow-up Questions",
      description: "Open questions requiring follow-up",
      icon: "?",
      group: "mom",
      available: true,
    });
  }

  if (mom?.meeting_insights) {
    cards.push({
      key: "meeting_insights",
      title: "Meeting Insights",
      description: "Engagement, sentiment & behavioral insights from MOM",
      icon: "◐",
      group: "mom",
      available: true,
    });
  }

  const whatsapp = getMomFormat(mom, "bullet_brief") || getMomFormat(mom, "whatsapp");
  if (whatsapp) {
    cards.push({
      key: "whatsapp_summary",
      title: "WhatsApp Summary",
      description: "Short bullet summary format",
      icon: "💬",
      group: "mom",
      available: true,
    });
  }

  const email = getMomFormat(mom, "email_recap") || getMomFormat(mom, "email");
  if (email) {
    cards.push({
      key: "email_recap",
      title: "Email Recap",
      description: "Email-ready meeting recap",
      icon: "✉",
      group: "mom",
      available: true,
    });
  }

  const press = getMomFormat(mom, "newspaper") || getMomFormat(mom, "press");
  if (press) {
    cards.push({
      key: "press_note",
      title: "Press Note",
      description: "Press-style meeting note",
      icon: "📰",
      group: "mom",
      available: true,
    });
  }

  if (hasCallInsights(mom) && callInsights) {
    cards.push({
      key: "call_insights",
      title: "Call Intelligence",
      description: "AI scores, KPIs, and manager insights",
      icon: "✦",
      group: "insights",
      available: true,
    });

    if (callInsights.sentimentTimeline?.length) {
      cards.push({
        key: "sentiment_analysis",
        title: "Sentiment Analysis",
        description: "Sentiment timeline, scores & tension",
        icon: "◐",
        group: "insights",
        available: true,
      });
    }

    if (callInsights.coachingOpportunities?.length) {
      cards.push({
        key: "coaching_opportunities",
        title: "Coaching Opportunities",
        description: "Actionable coaching recommendations",
        icon: "◎",
        group: "insights",
        available: true,
      });
    }

    if (callInsights.evidenceSnippets?.length) {
      cards.push({
        key: "evidence_snippets",
        title: "Evidence Snippets",
        description: "Quote evidence from the call",
        icon: "❝",
        group: "insights",
        available: true,
      });
    }

    if (callInsights.criticalMoments?.length) {
      cards.push({
        key: "critical_moments",
        title: "Critical Moments",
        description: "Key risk and escalation moments",
        icon: "⚡",
        group: "insights",
        available: true,
      });
    }
  }

  if (rawJson != null) {
    cards.push({
      key: "raw_json",
      title: "Raw Data (JSON)",
      description: "Complete raw API response from AI engine",
      icon: "{ }",
      group: "core",
      available: true,
    });
  }

  return cards;
}

export function getDefaultSelectedKeys(catalog: ExportCatalogEntry[]): ExportDataKey[] {
  const preferred: ExportDataKey[] = [
    "transcript",
    "transcript_formatted",
    "minutes_summary",
    "call_insights",
    "action_items",
    "key_discussion_points",
  ];
  const available = new Set(catalog.filter((c) => c.available).map((c) => c.key));
  const picked = preferred.filter((k) => available.has(k));
  if (picked.length) return picked;
  return catalog.filter((c) => c.available).slice(0, 4).map((c) => c.key);
}

export function catalogToAvailability(catalog: ExportCatalogEntry[]): Record<ExportDataKey, { available: boolean; reason?: string }> {
  const out = {} as Record<ExportDataKey, { available: boolean; reason?: string }>;
  for (const c of catalog) {
    out[c.key] = { available: c.available, reason: c.reason };
  }
  return out;
}
