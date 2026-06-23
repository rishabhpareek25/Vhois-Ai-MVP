import { useCallback, useEffect, useMemo, useState } from "react";
import { generateCallInsights, generateCustomInsights } from "../../api/client";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import { useMomUserEditsSave } from "../../hooks/useMomUserEditsSave";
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
  normalizeInsights,
} from "../../utils/insightsAdapters";
import { mergeInsightsWithUserEdits, emptyInsightsUserEdits } from "../../utils/userEditsUtils";
import { buildInsightsPrompt, DEFAULT_INSIGHT_PROMPT } from "../../utils/insightPrompts";
import { exportInsightsCsv, exportInsightsDocument } from "../../utils/insightsExport";
import { ContentSaveBar } from "../shared/ContentSaveBar";
import { ConversationBreakdownChart, OutcomePredictionGauges, SentimentEnergyTimeline } from "./InsightCharts";
import {
  CoachingOpportunitiesCard,
  EvidenceSnippetsCard,
  KeyInsightsCard,
  ManagerSummaryCard,
  NextBestActionsCard,
} from "./InsightContentCards";
import { CustomInsightSections } from "./CustomInsightSections";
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
  onSuccess?: (msg: string) => void;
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
  onSuccess,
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
  const [customGenerating, setCustomGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promptCollapsed, setPromptCollapsed] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>(null);

  const {
    userEdits,
    patchUserEdits,
    loadFromMom,
    saveStatus,
    handleSave,
  } = useMomUserEditsSave({
    jobId,
    versionId: null,
    enabled: hasTranscript && Boolean(mom?.call_insights),
    onSaved: (updated) => onMomUpdated(updated),
    onError,
  });

  const insightsUserEdits = userEdits.insights ?? emptyInsightsUserEdits();
  const patchInsightsEdits = useCallback(
    (patch: Partial<typeof insightsUserEdits>) => {
      patchUserEdits({ insights: { ...insightsUserEdits, ...patch } });
    },
    [insightsUserEdits, patchUserEdits]
  );

  const storedInsights = hasStoredCallInsights(mom);
  const customInsightItems = mom?.custom_insights ?? [];
  const hasGeneratedInsights = storedInsights || customInsightItems.length > 0;
  const showMainDashboard = storedInsights || (generating && !storedInsights);
  const insightsActionLabel = storedInsights ? "Regenerate Insights" : "Generate Insights";
  const customInsightActionLabel =
    customInsightItems.length > 0 ? "Regenerate custom insight" : "Generate custom insight";

  const insights: GeneratedInsights | null = useMemo(() => {
    if (storedInsights) return normalizeInsights(mom, transcript, packKey);
    return null;
  }, [mom, transcript, packKey, storedInsights]);

  const kpis = useMemo(() => (insights ? buildKpiStrip(insights) : []), [insights]);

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
      onSuccess?.("Call insights generated");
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
    onSuccess,
  ]);

  const runGenerateCustom = useCallback(async () => {
    if (!hasTranscript) return;
    const trimmed = prompt.trim();
    if (!trimmed) {
      const msg = "Enter a prompt describing the insight section you want generated.";
      setError(msg);
      onError(msg);
      return;
    }
    setCustomGenerating(true);
    setError(null);
    try {
      const res = await generateCustomInsights(jobId, trimmed);
      onMomUpdated(res.mom);
      onSuccess?.("Custom insight section generated");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to generate custom insight.";
      setError(msg);
      onError(msg);
    } finally {
      setCustomGenerating(false);
    }
  }, [hasTranscript, jobId, prompt, onMomUpdated, onError, onSuccess]);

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
      const merged = mergeInsightsWithUserEdits(insights, insightsUserEdits);
      const base = fileName.replace(/\.[^.]+$/, "") || "call";
      try {
        if (fmt === "share") {
          await navigator.clipboard?.writeText(window.location.href);
          onSuccess?.("Link copied to clipboard");
          return;
        }
        if (fmt === "csv") {
          exportInsightsCsv(merged, base);
          onSuccess?.("Insights exported as CSV");
          return;
        }
        await exportInsightsDocument(merged, fmt, base);
        onSuccess?.(`Insights exported as ${fmt.toUpperCase()}`);
      } catch (e) {
        onError(e instanceof Error ? e.message : "Export failed");
      }
    },
    [insights, storedInsights, insightsUserEdits, fileName, onError, onSuccess]
  );

  const showSidebar = isDesktop;
  const baseName = fileName.replace(/\.[^.]+$/, "") || "call";

  useEffect(() => {
    if (storedInsights && mom?.call_insights) {
      loadFromMom(mom.user_edits);
    }
  }, [storedInsights, mom?.call_insights?.id, loadFromMom]);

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
            hasInsights={storedInsights}
            onGenerate={() => void runGenerate()}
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
            customGenerating={customGenerating}
            customActionLabel={customInsightActionLabel}
            collapsed={isMobile && promptCollapsed}
            onPromptChange={setPrompt}
            onPackChange={setPackKey}
            onDepthChange={setDepth}
            onIncludeEvidence={setIncludeEvidence}
            onIncludeCoaching={setIncludeCoaching}
            onIncludeRisk={setIncludeRisk}
            onChipSelect={handleChipSelect}
            onGenerateCustom={() => void runGenerateCustom()}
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

          {!hasGeneratedInsights && !generating && (
            <div className="ins-empty-card">
              <strong>No insights generated yet</strong>
              <p>
                Configure your insight pack and prompt above, then click <strong>{insightsActionLabel}</strong> to
                analyze this call.
              </p>
              <div className="ins-empty-actions">
                <button type="button" className="ins-btn-primary" disabled={!hasTranscript || generating} onClick={() => void runGenerate()}>
                  {insightsActionLabel}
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

          {storedInsights && (
            <ContentSaveBar
              status={saveStatus}
              label="insights notes"
              onSave={() => void handleSave()}
            />
          )}

          {(showMainDashboard || customInsightItems.length > 0 || customGenerating) && (
            <div className={`ins-dashboard ${generating ? "loading" : ""}`}>
              {showMainDashboard && (
                <>
                  <InsightsKpiStrip kpis={kpis} loading={generating} />

                  <div className="ins-section-stack">
                    <section className="ins-section ins-section-full">
                      <article className="ins-panel-card">
                        <h3 className="ins-panel-title">
                          <span className="ins-panel-num">A.</span> Sentiment &amp; Energy Timeline
                        </h3>
                        {generating || !insights ? (
                          <div className="ins-skel-block tall" />
                        ) : (
                          <SentimentEnergyTimeline points={insights.sentimentTimeline} />
                        )}
                      </article>
                    </section>

                    <section className="ins-section ins-section-row">
                      <article className="ins-panel-card">
                        <h3 className="ins-panel-title">
                          <span className="ins-panel-num">B.</span> Conversation Breakdown
                        </h3>
                        {generating || !insights ? (
                          <div className="ins-skel-block" />
                        ) : (
                          <ConversationBreakdownChart data={insights.conversationBreakdown} />
                        )}
                      </article>
                      <AgentQualitySignalsCard items={insights?.agentQualitySignals ?? []} loading={generating || !insights} />
                    </section>

                    <section className="ins-section ins-section-row">
                      <CustomerBehaviorSignalsCard items={insights?.customerBehaviorSignals ?? []} loading={generating || !insights} />
                      <CoachingOpportunitiesCard
                        items={insights?.coachingOpportunities ?? []}
                        loading={generating || !insights}
                        userItems={insightsUserEdits.coachingOpportunities}
                        editsDisabled={generating || !storedInsights}
                        onUserItemsChange={(coachingOpportunities) =>
                          patchInsightsEdits({ coachingOpportunities })
                        }
                      />
                    </section>

                    <section className="ins-section ins-section-full">
                      <KeyInsightsCard
                        items={insights?.keyInsights ?? []}
                        loading={generating || !insights}
                        userItems={insightsUserEdits.keyInsights}
                        editsDisabled={generating || !storedInsights}
                        onUserItemsChange={(keyInsights) => patchInsightsEdits({ keyInsights })}
                      />
                    </section>

                    <section className="ins-section ins-section-full">
                      <CriticalMomentsTable
                        moments={insights?.criticalMoments ?? []}
                        loading={generating || !insights}
                        mobile={isMobile}
                        onSeek={onSeek}
                      />
                    </section>

                    <section className="ins-section ins-section-full">
                      <article className="ins-panel-card">
                        <h3 className="ins-panel-title">
                          <span className="ins-panel-num">H.</span> Outcome Prediction
                        </h3>
                        {generating || !insights ? (
                          <div className="ins-skel-block" />
                        ) : (
                          <OutcomePredictionGauges data={insights.outcomePrediction} />
                        )}
                      </article>
                    </section>

                    <section className="ins-section ins-section-full">
                      <ManagerSummaryCard
                        text={insights?.managerSummary ?? ""}
                        loading={generating || !insights}
                        userNote={insightsUserEdits.managerSummary}
                        editsDisabled={generating || !storedInsights}
                        onUserNoteChange={(managerSummary) => patchInsightsEdits({ managerSummary })}
                      />
                    </section>

                    <section className="ins-section ins-section-full">
                      <NextBestActionsCard
                        items={insights?.nextBestActions ?? []}
                        loading={generating || !insights}
                        userItems={insightsUserEdits.nextBestActions}
                        editsDisabled={generating || !storedInsights}
                        onUserItemsChange={(nextBestActions) => patchInsightsEdits({ nextBestActions })}
                      />
                    </section>

                    <section className="ins-section ins-section-full">
                      <EvidenceSnippetsCard
                        items={insights?.evidenceSnippets ?? []}
                        loading={generating || !insights}
                        mobile={isMobile}
                        onSeek={onSeek}
                      />
                    </section>
                  </div>
                </>
              )}

              <CustomInsightSections items={customInsightItems} loading={customGenerating} />
            </div>
          )}
        </div>

        {showSidebar && hasGeneratedInsights && (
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

      {isMobile && hasGeneratedInsights && (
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

      {!showSidebar && isTablet && hasGeneratedInsights && (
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
