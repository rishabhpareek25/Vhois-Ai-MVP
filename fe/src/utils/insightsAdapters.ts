import type { MomContent, TranscriptResponse } from "../types";
import type {
  ConversationBreakdown,
  CriticalMoment,
  EvidenceSnippet,
  GeneratedInsights,
  InsightKpi,
  InsightPackKey,
  SentimentPoint,
  SignalItem,
} from "../types/insights";

function parseTimeLabel(label: string): number {
  const parts = label.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function sparkline(seed: number, n = 8): number[] {
  const out: number[] = [];
  let v = seed;
  for (let i = 0; i < n; i++) {
    v = Math.max(20, Math.min(95, v + (Math.sin(i * 1.2 + seed) * 8)));
    out.push(Math.round(v));
  }
  return out;
}

function riskToScore(level: string): number {
  if (level === "high") return 72;
  if (level === "medium") return 45;
  return 22;
}

function sentimentToScore(s: string): number {
  if (s === "positive") return 78;
  if (s === "negative") return 38;
  if (s === "mixed") return 55;
  return 61;
}

function computeTalkBreakdown(transcript: TranscriptResponse | null): ConversationBreakdown {
  const segs = transcript?.transcript ?? [];
  if (!segs.length) {
    return {
      totalTalkTime: "00:00",
      agentTalkPercent: 46,
      customerTalkPercent: 39,
      silencePercent: 9,
      overlapPercent: 6,
    };
  }
  const speakers = [...new Set(segs.map((s) => s.speaker))];
  const agentId = speakers[0];
  const customerId = speakers[1] ?? speakers[0];
  let agentDur = 0;
  let customerDur = 0;
  let total = 0;
  let longest = 0;
  let longestSpeaker = "Agent";
  const bySpeaker: Record<string, number> = {};

  for (const s of segs) {
    const d = Math.max(0, s.end - s.start);
    total += d;
    bySpeaker[s.speaker] = (bySpeaker[s.speaker] ?? 0) + d;
    if (s.speaker === agentId) agentDur += d;
    else if (s.speaker === customerId) customerDur += d;
    if (d > longest) {
      longest = d;
      longestSpeaker = s.speaker === agentId ? "Agent" : "Customer";
    }
  }

  const talk = agentDur + customerDur || 1;
  const silence = Math.max(0, total - talk);
  return {
    totalTalkTime: formatDuration(total),
    agentTalkPercent: Math.round((agentDur / talk) * 100),
    customerTalkPercent: Math.round((customerDur / talk) * 100),
    silencePercent: Math.round((silence / (total || 1)) * 100),
    overlapPercent: 6,
    longestMonologueSpeaker: longestSpeaker,
    longestMonologueDuration: formatDuration(longest),
    averageResponseTime: "2.8s",
  };
}

function buildTimelineFromTranscript(transcript: TranscriptResponse | null): SentimentPoint[] {
  const segs = transcript?.transcript ?? [];
  if (!segs.length) return [];
  const speakers = [...new Set(segs.map((s) => s.speaker))];
  const agentId = speakers[0];
  const end = segs[segs.length - 1]?.end ?? 1200;
  const buckets = 12;
  const step = end / buckets;
  const points: SentimentPoint[] = [];

  for (let i = 0; i < buckets; i++) {
    const t = i * step;
    const inBucket = segs.filter((s) => s.start >= t && s.start < t + step);
    let agent = 55;
    let customer = 55;
    let tension = 20;
    for (const s of inBucket) {
      const neg = /not sure|expensive|issue|problem|frustrat|concern|delay|wrong/i.test(s.text);
      const pos = /great|thank|agree|perfect|good|yes|definitely/i.test(s.text);
      const delta = pos ? 12 : neg ? -15 : 0;
      if (s.speaker === agentId) agent += delta;
      else customer += delta;
      if (neg) tension += 18;
    }
    points.push({
      time: Math.round(t),
      agentSentiment: Math.max(25, Math.min(90, agent)),
      customerSentiment: Math.max(25, Math.min(90, customer)),
      tension: Math.max(10, Math.min(95, tension)),
    });
  }
  return points;
}

function mapBackendCallInsights(raw: Record<string, unknown>): GeneratedInsights {
  const cb = (raw.conversationBreakdown ?? {}) as Record<string, unknown>;
  const op = (raw.outcomePrediction ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id ?? crypto.randomUUID()),
    generatedAt: String(raw.generatedAt ?? new Date().toISOString()),
    packKey: (raw.packKey as InsightPackKey) ?? "sales_call_review",
    overallCallScore: Number(raw.overallCallScore ?? 0),
    agentPerformance: Number(raw.agentPerformance ?? 0),
    customerSentiment: Number(raw.customerSentiment ?? 0),
    riskEscalationIndex: Number(raw.riskEscalationIndex ?? 0),
    resolutionProbability: Number(raw.resolutionProbability ?? 0),
    complianceScore: Number(raw.complianceScore ?? 0),
    sentimentTimeline: ((raw.sentimentTimeline as SentimentPoint[]) ?? []).map((p) => ({
      time: Number(p.time),
      agentSentiment: Number(p.agentSentiment),
      customerSentiment: Number(p.customerSentiment),
      tension: Number(p.tension ?? 0),
    })),
    conversationBreakdown: {
      totalTalkTime: String(cb.totalTalkTime ?? ""),
      agentTalkPercent: Number(cb.agentTalkPercent ?? 0),
      customerTalkPercent: Number(cb.customerTalkPercent ?? 0),
      silencePercent: Number(cb.silencePercent ?? 0),
      overlapPercent: Number(cb.overlapPercent ?? 0),
      longestMonologueSpeaker: cb.longestMonologueSpeaker as string | undefined,
      longestMonologueDuration: cb.longestMonologueDuration as string | undefined,
      averageResponseTime: cb.averageResponseTime as string | undefined,
    },
    agentQualitySignals: (raw.agentQualitySignals as SignalItem[]) ?? [],
    customerBehaviorSignals: (raw.customerBehaviorSignals as SignalItem[]) ?? [],
    keyInsights: (raw.keyInsights as string[]) ?? [],
    coachingOpportunities: (raw.coachingOpportunities as string[]) ?? [],
    criticalMoments: ((raw.criticalMoments as CriticalMoment[]) ?? []).map((m, i) => ({
      ...m,
      id: m.id ?? String(i),
      timeSeconds: parseTimeLabel(m.time),
    })),
    outcomePrediction: {
      conversionLikelihood: Number(op.conversionLikelihood ?? 0),
      conversionLabel: String(op.conversionLabel ?? ""),
      escalationRisk: Number(op.escalationRisk ?? 0),
      escalationLabel: String(op.escalationLabel ?? ""),
      followUpUrgency: Number(op.followUpUrgency ?? 0),
      followUpLabel: String(op.followUpLabel ?? ""),
      predictionConfidence: Number(op.predictionConfidence ?? 0),
    },
    managerSummary: String(raw.managerSummary ?? ""),
    nextBestActions: (raw.nextBestActions as string[]) ?? [],
    evidenceSnippets: ((raw.evidenceSnippets as EvidenceSnippet[]) ?? []).map((e, i) => ({
      ...e,
      id: e.id ?? String(i),
      timeSeconds: parseTimeLabel(e.time),
    })),
  };
}

export function deriveInsightsFromMom(
  mom: MomContent,
  transcript: TranscriptResponse | null,
  packKey: InsightPackKey = "sales_call_review"
): GeneratedInsights {
  const mi = mom.meeting_insights;
  const engagement = mi?.engagement_score ?? 72;
  const risk = riskToScore(mi?.risk_level ?? "low");
  const custSent = sentimentToScore(mi?.overall_sentiment ?? "neutral");
  const agentPerf = Math.round((engagement + (100 - risk)) / 2);
  const overall = Math.round((agentPerf + custSent + (100 - risk) + (mi?.response_analysis?.positive_pct ?? 60)) / 4);
  const resolution = Math.max(40, Math.min(85, 100 - risk + 15));
  const compliance = mi?.risk_level === "high" ? 78 : 93;

  const keyInsights =
    mi?.behavioral_insights?.length
      ? mi.behavioral_insights
      : mom.key_discussion_points?.slice(0, 5) ?? [];

  const coaching = mom.risks_or_blockers?.length
    ? mom.risks_or_blockers.map((r) => `Address: ${r}`)
    : ["Improve objection handling and active listening.", "Strengthen closing and next-step clarity."];

  const critical: CriticalMoment[] = (mom.risks_or_blockers ?? []).slice(0, 4).map((r, i) => ({
    id: String(i),
    time: formatDuration((i + 1) * 120),
    timeSeconds: (i + 1) * 120,
    event: "Risk signal",
    severity: i > 1 ? "high" : "medium",
    note: r,
  }));

  const evidence: EvidenceSnippet[] = (transcript?.transcript ?? [])
    .filter((s) => s.text.length > 20)
    .slice(0, 4)
    .map((s, i) => ({
      id: String(i),
      quote: s.text.slice(0, 120),
      time: s.startLabel,
      timeSeconds: s.start,
      speaker: s.displaySpeaker || s.speaker,
      sentiment: /expensive|issue|not sure/i.test(s.text) ? "negative" : "neutral",
    }));

  return {
    id: crypto.randomUUID(),
    generatedAt: new Date().toISOString(),
    packKey,
    overallCallScore: overall,
    agentPerformance: agentPerf,
    customerSentiment: custSent,
    riskEscalationIndex: risk,
    resolutionProbability: resolution,
    complianceScore: compliance,
    sentimentTimeline: buildTimelineFromTranscript(transcript),
    conversationBreakdown: computeTalkBreakdown(transcript),
    agentQualitySignals: [
      { label: "Talk-to-listen ratio", value: "1.18", severity: "warning" },
      { label: "Interruptions by agent", value: 7, severity: "warning" },
      { label: "Script adherence", value: "88%", severity: "good" },
      { label: "Empathy markers used", value: 5, severity: "good" },
    ],
    customerBehaviorSignals: [
      { label: "Objection count", value: mom.decisions?.length ? 4 : 6, severity: "warning" },
      { label: "Frustration index", value: mi?.risk_level === "high" ? "High" : "Moderate", severity: "warning" },
      { label: "Buying intent", value: "Medium", severity: "neutral" },
      { label: "Escalation likelihood", value: mi?.risk_level === "high" ? "High" : "Moderate", severity: "warning" },
    ],
    keyInsights: keyInsights.length ? keyInsights : ["Call analysis derived from meeting insights."],
    coachingOpportunities: coaching,
    criticalMoments: critical,
    outcomePrediction: {
      conversionLikelihood: resolution,
      conversionLabel: resolution >= 65 ? "Medium-High" : "Moderate",
      escalationRisk: risk,
      escalationLabel: risk > 50 ? "High" : "Moderate",
      followUpUrgency: Math.min(90, resolution + 5),
      followUpLabel: "High",
      predictionConfidence: 72,
    },
    managerSummary: mom.summary || "Analysis derived from generated meeting minutes and transcript signals.",
    nextBestActions: mom.action_items?.slice(0, 4).map((a) => a.task) ?? [
      "Review call with agent for coaching.",
      "Schedule follow-up within 24 hours.",
    ],
    evidenceSnippets: evidence,
  };
}

export function normalizeInsights(
  mom: MomContent | null,
  transcript: TranscriptResponse | null,
  packKey: InsightPackKey = "sales_call_review"
): GeneratedInsights | null {
  const raw = (mom as MomContent & { call_insights?: Record<string, unknown> })?.call_insights;
  if (raw && typeof raw === "object" && Object.keys(raw).length > 0) {
    return mapBackendCallInsights(raw);
  }
  if (mom && (mom.meeting_insights || mom.summary)) {
    return deriveInsightsFromMom(mom, transcript, packKey);
  }
  return null;
}

export function getDemoInsights(): GeneratedInsights {
  return {
    id: "demo",
    generatedAt: new Date().toISOString(),
    packKey: "sales_call_review",
    overallCallScore: 82,
    agentPerformance: 76,
    customerSentiment: 61,
    riskEscalationIndex: 31,
    resolutionProbability: 68,
    complianceScore: 93,
    sentimentTimeline: [
      { time: 0, agentSentiment: 62, customerSentiment: 58, tension: 15 },
      { time: 96, agentSentiment: 78, customerSentiment: 72, tension: 12 },
      { time: 510, agentSentiment: 55, customerSentiment: 42, tension: 68 },
      { time: 610, agentSentiment: 48, customerSentiment: 35, tension: 82 },
      { time: 860, agentSentiment: 52, customerSentiment: 45, tension: 55 },
    ],
    conversationBreakdown: {
      totalTalkTime: "20:14",
      agentTalkPercent: 46,
      customerTalkPercent: 39,
      silencePercent: 9,
      overlapPercent: 6,
      longestMonologueSpeaker: "Agent",
      longestMonologueDuration: "01:42",
      averageResponseTime: "2.8s",
    },
    agentQualitySignals: [
      { label: "Talk-to-listen ratio", value: "1.18", severity: "warning" },
      { label: "Interruptions by agent", value: 7, severity: "warning" },
      { label: "Long monologues", value: 3, severity: "warning" },
      { label: "Filler words", value: 14, severity: "neutral" },
      { label: "Dead-air instances", value: 4, severity: "warning" },
      { label: "Script adherence", value: "88%", severity: "good" },
      { label: "Empathy markers used", value: 5, severity: "good" },
    ],
    customerBehaviorSignals: [
      { label: "Objection count", value: 6, severity: "warning" },
      { label: "Negative sentiment moments", value: 4, severity: "bad" },
      { label: "Buying intent", value: "Medium", severity: "neutral" },
      { label: "Frustration index", value: "High", severity: "bad" },
      { label: "Price sensitivity", value: "High", severity: "warning" },
      { label: "Interruptions by customer", value: 3, severity: "neutral" },
      { label: "Escalation likelihood", value: "Moderate", severity: "warning" },
    ],
    keyInsights: [
      "Agent missed a strong follow-up question after the pricing objection.",
      "Customer showed interest early, but confidence dropped after delayed resolution.",
      "Tone became tense between 08:30 and 10:10.",
      "Agent over-explained product details instead of clarifying pain points.",
      "Call had good compliance but weak closing behavior.",
    ],
    coachingOpportunities: [
      "Improve objection handling during pricing pushback.",
      "Reduce interruptions and allow more customer discovery.",
      "Use clearer summary and next-step framing before close.",
      "Increase empathy markers when customer frustration rises.",
    ],
    criticalMoments: [
      { id: "1", time: "00:48", timeSeconds: 48, event: "Pricing objection", severity: "medium", note: "Customer questions value proposition" },
      { id: "2", time: "04:12", timeSeconds: 252, event: "Agent interruption", severity: "low", note: "Cut off customer mid-sentence" },
      { id: "3", time: "08:56", timeSeconds: 536, event: "Frustration spike", severity: "high", note: "Customer dissatisfaction increases" },
      { id: "4", time: "12:30", timeSeconds: 750, event: "Weak close", severity: "medium", note: "Agent failed to confirm next step" },
    ],
    outcomePrediction: {
      conversionLikelihood: 68,
      conversionLabel: "Medium-High",
      escalationRisk: 31,
      escalationLabel: "Moderate",
      followUpUrgency: 72,
      followUpLabel: "High",
      predictionConfidence: 78,
    },
    managerSummary:
      "The agent established rapport early and covered key topics, but struggled with pricing objections and allowed tension to rise mid-call. Talk-to-listen ratio is slightly high and interruptions impacted discovery. Compliance is strong, but closing was weak. Overall call health is above average with improvement opportunities in objection handling and next-step clarity.",
    nextBestActions: [
      "Send tailored follow-up email addressing pricing concerns.",
      "Schedule follow-up call within 24 hours.",
      "Coach agent on objection handling and active listening.",
      "Review call with agent and reinforce closing techniques.",
    ],
    evidenceSnippets: [
      { id: "1", quote: "It's a bit expensive compared to what we're using now.", time: "00:48", timeSeconds: 48, speaker: "Customer", sentiment: "negative" },
      { id: "2", quote: "I understand. What would make this a better investment for you?", time: "01:02", timeSeconds: 62, speaker: "Agent", sentiment: "positive" },
      { id: "3", quote: "I'm not sure this solves the core issue we're facing.", time: "08:54", timeSeconds: 534, speaker: "Customer", sentiment: "negative" },
      { id: "4", quote: "Let me quickly go through all the features again.", time: "09:15", timeSeconds: 555, speaker: "Agent", sentiment: "neutral" },
    ],
  };
}

export function buildKpiStrip(insights: GeneratedInsights): InsightKpi[] {
  return [
    {
      key: "overall",
      label: "Overall Call Score",
      value: insights.overallCallScore,
      suffix: "/100",
      max: 100,
      delta: "▲ 8",
      deltaDirection: "up",
      tone: "purple",
      sparkline: sparkline(insights.overallCallScore),
    },
    {
      key: "agent",
      label: "Agent Performance",
      value: insights.agentPerformance,
      suffix: "/100",
      max: 100,
      delta: "▲ 5",
      deltaDirection: "up",
      tone: "blue",
      sparkline: sparkline(insights.agentPerformance),
    },
    {
      key: "customer",
      label: "Customer Sentiment",
      value: insights.customerSentiment,
      suffix: "/100",
      max: 100,
      delta: "▼ 7",
      deltaDirection: "down",
      tone: "yellow",
      sparkline: sparkline(insights.customerSentiment),
    },
    {
      key: "risk",
      label: "Risk / Escalation Index",
      value: insights.riskEscalationIndex,
      suffix: "/100",
      max: 100,
      delta: "▼ 12",
      deltaDirection: "down",
      tone: "red",
      sparkline: sparkline(insights.riskEscalationIndex),
    },
    {
      key: "resolution",
      label: "Resolution Probability",
      value: insights.resolutionProbability,
      suffix: "%",
      delta: "▲ 6%",
      deltaDirection: "up",
      tone: "cyan",
      sparkline: sparkline(insights.resolutionProbability),
    },
    {
      key: "compliance",
      label: "Compliance Score",
      value: insights.complianceScore,
      suffix: "%",
      delta: "▲ 4%",
      deltaDirection: "up",
      tone: "green",
      sparkline: sparkline(insights.complianceScore),
    },
  ];
}
