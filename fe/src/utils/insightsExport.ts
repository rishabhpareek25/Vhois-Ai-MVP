import type { GeneratedInsights } from "../types/insights";
import type { ExportFormatKey } from "../types/export";
import { DEFAULT_EXPORT_OPTIONS } from "../types/export";
import { downloadFormattedContent } from "./exportDownload";
import { downloadFile } from "./export";

export function buildInsightsMarkdown(insights: GeneratedInsights): string {
  const lines = [
    "# Call Intelligence Report",
    "",
    `Generated: ${new Date(insights.generatedAt).toLocaleString()}`,
    `Pack: ${insights.packKey}`,
    "",
    "## KPIs",
    `- Overall Call Score: ${insights.overallCallScore}/100`,
    `- Agent Performance: ${insights.agentPerformance}/100`,
    `- Customer Sentiment: ${insights.customerSentiment}/100`,
    `- Risk / Escalation: ${insights.riskEscalationIndex}/100`,
    `- Resolution Probability: ${insights.resolutionProbability}%`,
    `- Compliance Score: ${insights.complianceScore}%`,
    "",
    "## Manager Summary",
    insights.managerSummary,
    "",
    "## Key Insights",
    ...insights.keyInsights.map((k, i) => `${i + 1}. ${k}`),
    "",
    "## Coaching Opportunities",
    ...insights.coachingOpportunities.map((c) => `- ${c}`),
    "",
    "## Next Best Actions",
    ...insights.nextBestActions.map((a) => `- ${a}`),
  ];

  if (insights.evidenceSnippets?.length) {
    lines.push("", "## Evidence Snippets", ...insights.evidenceSnippets.map((e) => `> "${e.quote}" — ${e.speaker} (${e.time})`));
  }
  if (insights.criticalMoments?.length) {
    lines.push("", "## Critical Moments", "| Time | Event | Severity | Note |", "| --- | --- | --- | --- |");
    for (const m of insights.criticalMoments) {
      lines.push(`| ${m.time} | ${m.event} | ${m.severity} | ${m.note} |`);
    }
  }
  if (insights.sentimentTimeline?.length) {
    lines.push("", "## Sentiment Timeline");
    for (const p of insights.sentimentTimeline.slice(0, 30)) {
      lines.push(`- ${p.time}s: Agent ${p.agentSentiment}% / Customer ${p.customerSentiment}%`);
    }
  }

  return lines.join("\n");
}

export function exportInsightsJson(insights: GeneratedInsights, baseName: string) {
  downloadFile(JSON.stringify(insights, null, 2), `${baseName}-insights.json`, "application/json");
}

export function exportInsightsCsv(insights: GeneratedInsights, baseName: string) {
  const rows = [
    ["metric", "value"],
    ["overallCallScore", insights.overallCallScore],
    ["agentPerformance", insights.agentPerformance],
    ["customerSentiment", insights.customerSentiment],
    ["riskEscalationIndex", insights.riskEscalationIndex],
    ["resolutionProbability", insights.resolutionProbability],
    ["complianceScore", insights.complianceScore],
  ];
  const csv = rows.map((r) => r.join(",")).join("\n");
  downloadFile(csv, `${baseName}-metrics.csv`, "text/csv");
}

export function exportInsightsMd(insights: GeneratedInsights, baseName: string) {
  downloadFile(buildInsightsMarkdown(insights), `${baseName}-report.md`, "text/markdown");
}

export async function exportInsightsDocument(
  insights: GeneratedInsights,
  format: ExportFormatKey | "scorecard",
  baseName: string
) {
  const md = buildInsightsMarkdown(insights);
  const safe = baseName.replace(/\.[^.]+$/, "") || "insights";
  if (format === "scorecard") {
    await downloadFormattedContent("md", `vhois-insights-${safe}-scorecard`, md, DEFAULT_EXPORT_OPTIONS);
    return;
  }
  if (format === "csv") {
    exportInsightsCsv(insights, safe);
    return;
  }
  if (format === "json") {
    exportInsightsJson(insights, safe);
    return;
  }
  await downloadFormattedContent(format, `vhois-insights-${safe}`, md, DEFAULT_EXPORT_OPTIONS);
}
