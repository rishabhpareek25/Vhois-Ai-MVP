import type { AnalysisDepth, InsightPackKey } from "../types/insights";

export type InsightPackDef = {
  key: InsightPackKey;
  label: string;
  description: string;
};

export const INSIGHT_PACKS: InsightPackDef[] = [
  { key: "sales_call_review", label: "Sales Call Review", description: "Conversion, objections, closing" },
  { key: "support_qa", label: "Support QA", description: "Resolution quality and empathy" },
  { key: "collections_review", label: "Collections Review", description: "Payment and negotiation" },
  { key: "compliance_watch", label: "Compliance Watch", description: "Regulatory and risk signals" },
];

export const AI_SUGGESTION_CHIPS = [
  { id: "mistakes", label: "Find agent mistakes", prompt: "Find agent mistakes and missed opportunities in this call." },
  { id: "objections", label: "Detect customer objections", prompt: "Detect all customer objections and how the agent handled them." },
  { id: "escalation", label: "Identify escalation risk", prompt: "Identify escalation risk events and tension spikes." },
  { id: "compliance", label: "Score compliance", prompt: "Score compliance signals and any policy violations." },
  { id: "coaching", label: "Extract coaching notes", prompt: "Extract specific coaching notes for the agent manager." },
  { id: "closing", label: "Find weak closing moments", prompt: "Find weak closing moments and missed next-step confirmations." },
  { id: "sentiment", label: "Compare agent vs customer sentiment", prompt: "Compare agent vs customer sentiment over the call timeline." },
  { id: "critical", label: "Show critical call moments", prompt: "Show critical call moments with timestamps and evidence." },
];

export const DEFAULT_INSIGHT_PROMPT =
  "Analyze this call for agent performance, customer sentiment, objections, risk events, compliance signals, coaching opportunities, and evidence-backed manager insights.";

export const ANALYSIS_DEPTHS: { key: AnalysisDepth; label: string }[] = [
  { key: "quick", label: "Quick" },
  { key: "standard", label: "Standard" },
  { key: "deep", label: "Deep" },
];

export function getInsightPack(key: InsightPackKey): InsightPackDef {
  return INSIGHT_PACKS.find((p) => p.key === key) ?? INSIGHT_PACKS[0];
}

export function buildInsightsPrompt(base: string, packKey: InsightPackKey, depth: AnalysisDepth): string {
  const pack = getInsightPack(packKey);
  return `${base}\n\nInsight pack: ${pack.label}. Analysis depth: ${depth}.`;
}
