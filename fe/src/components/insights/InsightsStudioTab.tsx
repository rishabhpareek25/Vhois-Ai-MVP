import { useCallback, useEffect, useMemo, useState } from "react";
import { generateCallInsights } from "../../api/client";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import type { MomContent, TranscriptResponse } from "../../types";
import type {
  AnalysisDepth,
  GeneratedInsights,
  InsightPackKey,
  InsightsFilters,
} from "../../types/insights";
import { DEFAULT_INSIGHTS_FILTERS } from "../../types/insights";
import {
  buildKpiStrip,
  deriveInsightsFromMom,
  getDemoInsights,
  normalizeInsights,
} from "../../utils/insightsAdapters";
import { buildInsightsPrompt, DEFAULT_INSIGHT_PROMPT } from "../../utils/insightPrompts";
import { exportInsightsCsv, exportInsightsDocument } from "../../utils/insightsExport";
import { ConversationBreakdownChart, OutcomePredictionGauges, SentimentEnergyTimeline } from "./InsightCharts";
import {
  CoachingOpportunitiesCard,
  EvidenceSnippetsCard,
  KeyInsightsCard,
  ManagerSummaryCard,
  NextBestActionsCard,
} from "./InsightContentCards";
import { CriticalMomentsTable } from "./CriticalMomentsTable";
import { InsightPromptEditor } from "./InsightPromptEditor";
import { AgentQualitySignalsCard, CustomerBehaviorSignalsCard } from "./InsightSignalCards";
import { InsightsHero } from "./InsightsHero";
import { InsightsKpiStrip } from "./InsightsKpiStrip";
import { InsightsRightSidebar } from "./InsightsRightSidebar";
import {
  MobileBenchmarksSheet,
  MobileExportSheet,
  MobileFiltersSheet,
  MobileInsightPacksSheet,
  MobileInsightsActionBar,
} from "./mobile/MobileInsightsSheets";

type Props = {
  jobId: string;
  fileName: string;
  transcript: TranscriptResponse | null;
  mom: MomContent | null;
  hasTranscript: boolean;
  onMomUpdated: (mom: MomContent) => void;
  onError: (msg: string) => void;
  onSeek?: (seconds: number) => void;
};

type MobileSheet = "packs" | "filters" | "benchmarks" | "export" | null;

function hasStoredCallInsights(mom: MomContent | null): boolean {
  const ci = mom?.call_insights;
  if (!ci || typeof ci !== "object") return false;
  return "overallCallScore" in ci || "agentPerformance" in ci;
}

export function InsightsStudioTab({
  jobId,
  fileName,
  transcript,
  mom,
  hasTranscript,
  onMomUpdated,
  onError,
  onSeek,
}: Props) {
  const { isDesktop, isTablet, isMobile } = useBreakpoint();
  const [packKey, setPackKey] = useState<InsightPackKey>("sales_call_review");
  const [prompt, setPrompt] = useState(DEFAULT_INSIGHT_PROMPT);
  const [depth, setDepth] = useState<AnalysisDepth>("standard");
  const [includeEvidence, setIncludeEvidence] = useState(true);
  const [includeCoaching, setIncludeCoaching] = useState(true);
  const [includeRisk, setIncludeRisk] = useState(true);
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [filters, setFilters] = useState<InsightsFilters>(DEFAULT_INSIGHTS_FILTERS);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promptCollapsed, setPromptCollapsed] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>(null);

  const storedInsights = hasStoredCallInsights(mom);

  const insights: GeneratedInsights | null = useMemo(() => {
    if (storedInsights) return normalizeInsights(mom, transcript, packKey);
    if (mom && (mom.meeting_insights || mom.summary)) {
      return deriveInsightsFromMom(mom, transcript, packKey);
    }
    return null;
  }, [mom, transcript, packKey, storedInsights]);

  const displayInsights = insights ?? getDemoInsights();
  const isEmpty = !storedInsights && !generating && !insights;
  const showFadedPreview = isEmpty;
  const kpis = useMemo(() => buildKpiStrip(displayInsights), [displayInsights]);

  const runGenerate = useCallback(async () => {
    if (!hasTranscript) return;
    setGenerating(true);
    setError(null);
    try {
      const fullPrompt = buildInsightsPrompt(prompt, packKey, depth);
      const res = await generateCallInsights(jobId, {
        insightPackKey: packKey,
        prompt: fullPrompt,
        analysisDepth: depth,
        includeEvidenceSnippets: includeEvidence,
        includeCoachingActions: includeCoaching,
        includeRiskEvents: includeRisk,
      });
      onMomUpdated(res.mom);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to generate insights. Please try again.";
      setError(msg);
      onError(msg);
    } finally {
      setGenerating(false);
    }
  }, [
    hasTranscript,
    jobId,
    prompt,
    packKey,
    depth,
    includeEvidence,
    includeCoaching,
    includeRisk,
    onMomUpdated,
    onError,
  ]);

  const handleChipSelect = useCallback((id: string, chipPrompt: string) => {
    setActiveChip(id);
    setPrompt((prev) => (prev.includes(chipPrompt) ? prev : `${prev.trim()}\n${chipPrompt}`.trim()));
  }, []);

  const handleExport = useCallback(
    async (fmt: "pdf" | "scorecard" | "csv" | "share") => {
      if (!insights || !storedInsights) {
        onError("Generate call insights first to export this report.");
        return;
      }
      const base = fileName.replace(/\.[^.]+$/, "") || "call";
      try {
        if (fmt === "share") {
          await navigator.clipboard?.writeText(window.location.href);
          return;
        }
        if (fmt === "csv") {
          exportInsightsCsv(insights, base);
          return;
        }
        await exportInsightsDocument(insights, fmt, base);
      } catch (e) {
        onError(e instanceof Error ? e.message : "Export failed");
      }
    },
    [insights, storedInsights, fileName, onError]
  );

  const showSidebar = isDesktop;
  const baseName = fileName.replace(/\.[^.]+$/, "") || "call";

  useEffect(() => {
    if (storedInsights && mom?.call_insights?.packKey) {
      setPackKey(mom.call_insights.packKey);
    }
  }, [storedInsights, mom?.call_insights?.packKey]);

  return (
    <div className="ins-studio">
      <div className={`ins-studio-body ${showSidebar ? "with-sidebar" : ""}`}>
        <div className="ins-studio-main-scroll">
          <InsightsHero
            generating={generating}
            disabled={!hasTranscript}
            onGenerate={() => void runGenerate()}
            onRerun={() => void runGenerate()}
          />

          <InsightPromptEditor
            prompt={prompt}
            packKey={packKey}
            depth={depth}
            includeEvidence={includeEvidence}
            includeCoaching={includeCoaching}
            includeRisk={includeRisk}
            activeChip={activeChip}
            generating={generating}
            collapsed={isMobile && promptCollapsed}
            onPromptChange={setPrompt}
            onPackChange={setPackKey}
            onDepthChange={setDepth}
            onIncludeEvidence={setIncludeEvidence}
            onIncludeCoaching={setIncludeCoaching}
            onIncludeRisk={setIncludeRisk}
            onChipSelect={handleChipSelect}
            onGenerateCustom={() => void runGenerate()}
            onToggleCollapse={isMobile ? () => setPromptCollapsed((v) => !v) : undefined}
          />

          {error && (
            <div className="ins-error-card" role="alert">
              <strong>Insights generation failed</strong>
              <p>We could not analyze this call. Please retry or adjust your prompt.</p>
              <div className="ins-error-actions">
                <button type="button" className="ins-btn-primary" onClick={() => void runGenerate()}>
                  Retry
                </button>
                <button type="button" className="ins-btn-secondary" onClick={() => setError(null)}>
                  Edit prompt
                </button>
              </div>
            </div>
          )}

          {isEmpty && (
            <div className="ins-empty-card">
              <strong>No insights generated yet</strong>
              <p>
                Generate call intelligence from this transcript to evaluate performance, sentiment, risks, and
                coaching opportunities.
              </p>
              <div className="ins-empty-actions">
                <button type="button" className="ins-btn-primary" disabled={!hasTranscript || generating} onClick={() => void runGenerate()}>
                  Generate Insights
                </button>
                <button
                  type="button"
                  className="ins-btn-secondary"
                  disabled={!hasTranscript || generating}
                  onClick={() => {
                    setPackKey("sales_call_review");
                    void runGenerate();
                  }}
                >
                  Try Sales Call Review
                </button>
                <button
                  type="button"
                  className="ins-btn-secondary"
                  disabled={!hasTranscript || generating}
                  onClick={() => {
                    setPackKey("support_qa");
                    void runGenerate();
                  }}
                >
                  Try Support QA
                </button>
              </div>
            </div>
          )}

          <div className={`ins-dashboard ${showFadedPreview ? "faded-preview" : ""} ${generating ? "loading" : ""}`}>
            <InsightsKpiStrip kpis={kpis} loading={generating} />

            <div className="ins-section-stack">
              <section className="ins-section ins-section-full">
                <article className="ins-panel-card">
                  <h3 className="ins-panel-title">
                    <span className="ins-panel-num">A.</span> Sentiment &amp; Energy Timeline
                  </h3>
                  {generating ? (
                    <div className="ins-skel-block tall" />
                  ) : (
                    <SentimentEnergyTimeline points={displayInsights.sentimentTimeline} />
                  )}
                </article>
              </section>

              <section className="ins-section ins-section-row">
                <article className="ins-panel-card">
                  <h3 className="ins-panel-title">
                    <span className="ins-panel-num">B.</span> Conversation Breakdown
                  </h3>
                  {generating ? (
                    <div className="ins-skel-block" />
                  ) : (
                    <ConversationBreakdownChart data={displayInsights.conversationBreakdown} />
                  )}
                </article>
                <AgentQualitySignalsCard items={displayInsights.agentQualitySignals} loading={generating} />
              </section>

              <section className="ins-section ins-section-row">
                <CustomerBehaviorSignalsCard items={displayInsights.customerBehaviorSignals} loading={generating} />
                <CoachingOpportunitiesCard items={displayInsights.coachingOpportunities} loading={generating} />
              </section>

              <section className="ins-section ins-section-full">
                <KeyInsightsCard items={displayInsights.keyInsights} loading={generating} />
              </section>

              <section className="ins-section ins-section-full">
                <CriticalMomentsTable
                  moments={displayInsights.criticalMoments}
                  loading={generating}
                  mobile={isMobile}
                  onSeek={onSeek}
                />
              </section>

              <section className="ins-section ins-section-full">
                <article className="ins-panel-card">
                  <h3 className="ins-panel-title">
                    <span className="ins-panel-num">H.</span> Outcome Prediction
                  </h3>
                  {generating ? (
                    <div className="ins-skel-block" />
                  ) : (
                    <OutcomePredictionGauges data={displayInsights.outcomePrediction} />
                  )}
                </article>
              </section>

              <section className="ins-section ins-section-full">
                <ManagerSummaryCard text={displayInsights.managerSummary} loading={generating} />
              </section>

              <section className="ins-section ins-section-full">
                <NextBestActionsCard items={displayInsights.nextBestActions} loading={generating} />
              </section>

              <section className="ins-section ins-section-full">
                <EvidenceSnippetsCard
                  items={displayInsights.evidenceSnippets}
                  loading={generating}
                  mobile={isMobile}
                  onSeek={onSeek}
                />
              </section>
            </div>
          </div>
        </div>

        {showSidebar && (
          <div className="ins-studio-sidebar-wrap">
            <InsightsRightSidebar
              packKey={packKey}
              filters={filters}
              insights={insights}
              canExport={storedInsights}
              onSelectPack={setPackKey}
              onFilterChange={(f) => setFilters((prev) => ({ ...prev, ...f }))}
              onResetFilters={() => setFilters(DEFAULT_INSIGHTS_FILTERS)}
              onExport={handleExport}
            />
          </div>
        )}
      </div>

      {isMobile && (
        <>
          <MobileInsightsActionBar
            onPacks={() => setMobileSheet("packs")}
            onFilters={() => setMobileSheet("filters")}
            onBenchmarks={() => setMobileSheet("benchmarks")}
            onExport={() => setMobileSheet("export")}
          />
          <MobileInsightPacksSheet
            open={mobileSheet === "packs"}
            packKey={packKey}
            onClose={() => setMobileSheet(null)}
            onSelect={setPackKey}
          />
          <MobileFiltersSheet
            open={mobileSheet === "filters"}
            filters={filters}
            onClose={() => setMobileSheet(null)}
            onChange={(f) => setFilters((prev) => ({ ...prev, ...f }))}
            onReset={() => setFilters(DEFAULT_INSIGHTS_FILTERS)}
          />
          <MobileBenchmarksSheet
            open={mobileSheet === "benchmarks"}
            insights={insights}
            onClose={() => setMobileSheet(null)}
          />
          <MobileExportSheet
            open={mobileSheet === "export"}
            disabled={!storedInsights}
            onClose={() => setMobileSheet(null)}
            onExport={handleExport}
          />
        </>
      )}

      {!showSidebar && isTablet && (
        <div className="ins-tablet-sidebar">
          <InsightsRightSidebar
            packKey={packKey}
            filters={filters}
            insights={insights}
            canExport={storedInsights}
            onSelectPack={setPackKey}
            onFilterChange={(f) => setFilters((prev) => ({ ...prev, ...f }))}
            onResetFilters={() => setFilters(DEFAULT_INSIGHTS_FILTERS)}
            onExport={handleExport}
          />
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {generating ? "Generating insights" : insights ? `Insights loaded for ${baseName}` : "No insights"}
      </span>
    </div>
  );
}
