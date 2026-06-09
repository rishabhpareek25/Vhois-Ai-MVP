export type InsightPackKey =
  | "sales_call_review"
  | "support_qa"
  | "collections_review"
  | "compliance_watch";

export type InsightSeverity = "low" | "medium" | "high" | "critical";
export type InsightTrendDirection = "up" | "down" | "neutral";
export type AnalysisDepth = "quick" | "standard" | "deep";
export type KpiTone = "purple" | "blue" | "yellow" | "red" | "cyan" | "green";

export type InsightKpi = {
  key: string;
  label: string;
  value: string | number;
  suffix?: string;
  max?: number;
  delta?: string;
  deltaDirection?: InsightTrendDirection;
  tone: KpiTone;
  sparkline?: number[];
};

export type SentimentPoint = {
  time: number;
  agentSentiment: number;
  customerSentiment: number;
  tension?: number;
};

export type ConversationBreakdown = {
  totalTalkTime: string;
  agentTalkPercent: number;
  customerTalkPercent: number;
  silencePercent: number;
  overlapPercent: number;
  longestMonologueSpeaker?: string;
  longestMonologueDuration?: string;
  averageResponseTime?: string;
};

export type SignalItem = {
  label: string;
  value: string | number;
  severity: "good" | "neutral" | "warning" | "bad";
};

export type CriticalMoment = {
  id: string;
  time: string;
  event: string;
  severity: InsightSeverity;
  note: string;
  speaker?: string;
  quote?: string;
  timeSeconds?: number;
};

export type OutcomePrediction = {
  conversionLikelihood: number;
  conversionLabel: string;
  escalationRisk: number;
  escalationLabel: string;
  followUpUrgency: number;
  followUpLabel: string;
  predictionConfidence: number;
};

export type EvidenceSnippet = {
  id: string;
  quote: string;
  time: string;
  speaker: string;
  sentiment?: "positive" | "neutral" | "negative";
  timeSeconds?: number;
};

export type GeneratedInsights = {
  id: string;
  generatedAt: string;
  packKey: InsightPackKey;
  overallCallScore: number;
  agentPerformance: number;
  customerSentiment: number;
  riskEscalationIndex: number;
  resolutionProbability: number;
  complianceScore: number;
  sentimentTimeline: SentimentPoint[];
  conversationBreakdown: ConversationBreakdown;
  agentQualitySignals: SignalItem[];
  customerBehaviorSignals: SignalItem[];
  keyInsights: string[];
  coachingOpportunities: string[];
  criticalMoments: CriticalMoment[];
  outcomePrediction: OutcomePrediction;
  managerSummary: string;
  nextBestActions: string[];
  evidenceSnippets: EvidenceSnippet[];
};

export type InsightsGenerateOptions = {
  insightPackKey: InsightPackKey;
  prompt: string;
  analysisDepth: AnalysisDepth;
  includeEvidenceSnippets: boolean;
  includeCoachingActions: boolean;
  includeRiskEvents: boolean;
};

export type InsightsFilters = {
  agentView: string;
  customerView: string;
  sentiment: string;
  objections: string;
  compliance: string;
  riskEvents: string;
};

export const DEFAULT_INSIGHTS_FILTERS: InsightsFilters = {
  agentView: "all",
  customerView: "all",
  sentiment: "all",
  objections: "all",
  compliance: "all",
  riskEvents: "all",
};
