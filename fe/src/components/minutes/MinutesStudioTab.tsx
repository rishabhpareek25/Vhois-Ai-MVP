import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { generateCustomContent, generateMom, generateMomFormat } from "../../api/client";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import type { MomContent, TranscriptResponse } from "../../types";
import type {
  MinutesAudience,
  MinutesLength,
  MinutesTemplateKey,
  MinutesTone,
  MinutesVersionEntry,
  OutputFormatKey,
  PromptFormat,
} from "../../types/minutes";
import { normalizeMomToGenerated } from "../../utils/minutesAdapters";
import { copyMinutesText, exportMinutes, type ExportFormat } from "../../utils/minutesExport";
import { buildGenerationPrompt, getGenerateButtonLabel, getTemplate } from "../../utils/minutesTemplates";
import { Loader } from "../Loader";
import { GeneratedMinutesPanel } from "./GeneratedMinutesPanel";
import { MinutesHero } from "./MinutesHero";
import { MinutesRightSidebar } from "./MinutesRightSidebar";
import { MobileMinutesActions, type MobileMinutesSheet } from "./MobileMinutesActions";
import { MobileMinutesSheets } from "./MobileMinutesSheets";
import { PromptEditorCard } from "./PromptEditorCard";
import { QuickTemplateChips } from "./QuickTemplateChips";

type Props = {
  jobId: string;
  fileName: string;
  transcript: TranscriptResponse | null;
  existingMom: MomContent | null;
  hasTranscript: boolean;
  awaitingTranscript: boolean;
  onMomUpdated: (mom: MomContent) => void;
  onError: (msg: string) => void;
};

const FORMAT_API_MAP = {
  whatsapp: "bullet_brief" as const,
  email: "email_recap" as const,
  press: "newspaper" as const,
};

export function MinutesStudioTab({
  jobId,
  fileName,
  existingMom,
  hasTranscript,
  awaitingTranscript,
  onMomUpdated,
  onError,
}: Props) {
  const { isDesktop, isTablet, isMobile } = useBreakpoint();
  const promptEditedRef = useRef(false);
  const outputRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  const [templateKey, setTemplateKey] = useState<MinutesTemplateKey>("formal_mom");
  const [outputFormat, setOutputFormat] = useState<OutputFormatKey>("structured_minutes");
  const [customPromptEnabled, setCustomPromptEnabled] = useState(false);
  const [prompt, setPrompt] = useState(getTemplate("formal_mom").defaultPrompt);
  const [tone, setTone] = useState<MinutesTone>("professional");
  const [promptFormat, setPromptFormat] = useState<PromptFormat>("structured");
  const [audience, setAudience] = useState<MinutesAudience>("internal");
  const [length, setLength] = useState<MinutesLength>("standard");
  const [includeNamedSpeakers, setIncludeNamedSpeakers] = useState(true);
  const [includeDecisions, setIncludeDecisions] = useState(true);
  const [includeActionItems, setIncludeActionItems] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [formatGenerating, setFormatGenerating] = useState<"whatsapp" | "email" | "press" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<MinutesVersionEntry[]>([]);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [mobileSheet, setMobileSheet] = useState<MobileMinutesSheet>(null);
  const [promptCollapsed, setPromptCollapsed] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  const activeMinutes = useMemo(
    () => versions.find((v) => v.id === activeVersionId)?.minutes ?? null,
    [versions, activeVersionId]
  );

  const buildMeta = useCallback(
    (id: string, version: string, createdAt: string, tpl: MinutesTemplateKey, fmt: OutputFormatKey) => ({
      id,
      version,
      createdAt,
      templateKey: tpl,
      outputFormat: fmt,
    }),
    []
  );

  const pushVersion = useCallback(
    (mom: MomContent, tpl: MinutesTemplateKey, fmt: OutputFormatKey) => {
      const id = crypto.randomUUID();
      const versionLabel = versions.length === 0 ? "v1" : `v${versions.length + 1}`;
      const createdAt = new Date().toISOString();
      const entry: MinutesVersionEntry = {
        id,
        version: versionLabel,
        createdAt,
        minutes: normalizeMomToGenerated(mom, buildMeta(id, versionLabel, createdAt, tpl, fmt)),
      };
      setVersions((prev) => [entry, ...prev]);
      setActiveVersionId(id);
      return entry;
    },
    [versions.length, buildMeta]
  );

  const refreshActiveVersion = useCallback(
    (mom: MomContent, tpl?: MinutesTemplateKey) => {
      setVersions((prev) =>
        prev.map((v) => {
          if (v.id !== activeVersionId) return v;
          const template = tpl ?? v.minutes.templateKey;
          return {
            ...v,
            minutes: normalizeMomToGenerated(
              mom,
              buildMeta(v.id, v.version, v.createdAt, template, v.minutes.outputFormat)
            ),
          };
        })
      );
    },
    [activeVersionId, buildMeta]
  );

  useEffect(() => {
    if (!existingMom || versions.length > 0) return;
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const entry: MinutesVersionEntry = {
      id,
      version: "v1",
      createdAt,
      minutes: normalizeMomToGenerated(existingMom, buildMeta(id, "v1", createdAt, "formal_mom", "structured_minutes")),
    };
    setVersions([entry]);
    setActiveVersionId(id);
  }, [existingMom, versions.length, buildMeta]);

  const handleSelectTemplate = useCallback((key: MinutesTemplateKey) => {
    setTemplateKey(key);
    if (!promptEditedRef.current) {
      setPrompt(getTemplate(key).defaultPrompt);
      setCustomPromptEnabled(false);
    }
  }, []);

  const handlePromptChange = useCallback((v: string) => {
    promptEditedRef.current = true;
    setCustomPromptEnabled(true);
    setPrompt(v);
  }, []);

  const runGenerate = useCallback(async () => {
    if (!hasTranscript || generating) return;
    setGenerating(true);
    setError(null);
    try {
      const builtPrompt = buildGenerationPrompt(templateKey, {
        customPromptEnabled,
        prompt,
        tone,
        audience,
        length,
        promptFormat,
        includeNamedSpeakers,
        includeDecisions,
        includeActionItems,
      });

      let mom: MomContent;
      if (templateKey === "formal_mom" && !customPromptEnabled) {
        mom = (
          await generateMom(jobId, {
            includeSummary: true,
            includeActionItems,
            includeDecisions,
            includeRisks: true,
            includeSpeakerInsights: includeNamedSpeakers,
            includeMeetingInsights: true,
          })
        ).mom;
      } else {
        mom = (await generateCustomContent(jobId, builtPrompt)).mom;
      }

      onMomUpdated(mom);
      pushVersion(mom, templateKey, outputFormat);
      window.requestAnimationFrame(() => {
        outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to generate minutes.";
      setError(msg);
      onError(msg);
    } finally {
      setGenerating(false);
    }
  }, [
    hasTranscript,
    generating,
    templateKey,
    customPromptEnabled,
    prompt,
    tone,
    audience,
    length,
    promptFormat,
    includeNamedSpeakers,
    includeDecisions,
    includeActionItems,
    jobId,
    outputFormat,
    onMomUpdated,
    onError,
    pushVersion,
  ]);

  const runGenerateFormat = useCallback(
    async (format: "whatsapp" | "email" | "press") => {
      if (!hasTranscript || formatGenerating) return;
      setFormatGenerating(format);
      setError(null);
      try {
        const mom = (await generateMomFormat(jobId, FORMAT_API_MAP[format])).mom;
        onMomUpdated(mom);
        if (activeVersionId) {
          refreshActiveVersion(mom);
        } else {
          pushVersion(mom, templateKey, outputFormat);
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to generate format.";
        setError(msg);
        onError(msg);
      } finally {
        setFormatGenerating(null);
      }
    },
    [
      hasTranscript,
      formatGenerating,
      jobId,
      onMomUpdated,
      activeVersionId,
      refreshActiveVersion,
      pushVersion,
      templateKey,
      outputFormat,
      onError,
    ]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (!generating && hasTranscript) void runGenerate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runGenerate, generating, hasTranscript]);

  const scrollToSidebar = () => sidebarRef.current?.scrollIntoView({ behavior: "smooth" });

  if (awaitingTranscript && !hasTranscript) {
    return <Loader label="Waiting for transcript…" />;
  }

  const baseName = fileName.replace(/\.[^.]+$/, "") || "minutes";
  const showSidebar = isDesktop || isTablet;
  const generateLabel = useMemo(() => getGenerateButtonLabel(templateKey), [templateKey]);

  return (
    <div className="mom-studio">
      <div className={`mom-studio-body ${showSidebar ? "with-sidebar" : ""}`}>
        <div className="mom-studio-main-scroll" ref={mainScrollRef}>
          <MinutesHero generateLabel={generateLabel} />

          <QuickTemplateChips
            selected={templateKey}
            onSelect={handleSelectTemplate}
            onViewAll={isMobile ? () => setMobileSheet("templates") : scrollToSidebar}
          />

          <PromptEditorCard
            prompt={prompt}
            customPromptEnabled={customPromptEnabled}
            tone={tone}
            promptFormat={promptFormat}
            audience={audience}
            length={length}
            includeNamedSpeakers={includeNamedSpeakers}
            includeDecisions={includeDecisions}
            includeActionItems={includeActionItems}
            disabled={!hasTranscript}
            generating={generating}
            generateLabel={generateLabel}
            collapsed={isMobile && promptCollapsed}
            onPromptChange={handlePromptChange}
            onCustomToggle={setCustomPromptEnabled}
            onToneChange={setTone}
            onFormatChange={setPromptFormat}
            onAudienceChange={setAudience}
            onLengthChange={setLength}
            onIncludeNamedSpeakers={setIncludeNamedSpeakers}
            onIncludeDecisions={setIncludeDecisions}
            onIncludeActionItems={setIncludeActionItems}
            onToggleCollapse={isMobile ? () => setPromptCollapsed((v) => !v) : undefined}
            onGenerate={() => void runGenerate()}
          />

          <div ref={outputRef}>
            <GeneratedMinutesPanel
              minutes={activeMinutes}
              generating={generating}
              formatGenerating={formatGenerating}
              error={error}
              hasTranscript={hasTranscript}
              mobile={isMobile}
              generateLabel={generateLabel}
              onRegenerate={() => void runGenerate()}
              onCopy={() => activeMinutes && void copyMinutesText(activeMinutes)}
              onDownload={(fmt) => activeMinutes && void exportMinutes(activeMinutes, fmt, baseName)}
              onRetry={() => void runGenerate()}
              onTryTemplate={(t) => {
                handleSelectTemplate(t);
                void runGenerate();
              }}
              onGenerateFormat={(f) => void runGenerateFormat(f)}
            />
          </div>
        </div>

        {showSidebar && (
          <div className="mom-studio-sidebar-wrap" ref={sidebarRef}>
            <MinutesRightSidebar
              selectedTemplate={templateKey}
              selectedFormat={outputFormat}
              versions={versions}
              activeVersionId={activeVersionId}
              hasMinutes={Boolean(activeMinutes)}
              onSelectTemplate={handleSelectTemplate}
              onSelectFormat={setOutputFormat}
              onSelectVersion={setActiveVersionId}
              onExport={(fmt: ExportFormat) => activeMinutes && void exportMinutes(activeMinutes, fmt, baseName)}
              onViewAllTemplates={scrollToSidebar}
            />
          </div>
        )}
      </div>

      {isMobile && (
        <>
          <MobileMinutesActions
            onTemplates={() => setMobileSheet("templates")}
            onFormat={() => setMobileSheet("format")}
            onHistory={() => setMobileSheet("history")}
            onExport={() => setMobileSheet("export")}
          />
          <MobileMinutesSheets
            sheet={mobileSheet}
            onClose={() => setMobileSheet(null)}
            selectedTemplate={templateKey}
            selectedFormat={outputFormat}
            versions={versions}
            activeVersionId={activeVersionId}
            hasMinutes={Boolean(activeMinutes)}
            onSelectTemplate={handleSelectTemplate}
            onSelectFormat={setOutputFormat}
            onSelectVersion={setActiveVersionId}
            onExport={(fmt) => activeMinutes && void exportMinutes(activeMinutes, fmt, baseName)}
            onCopy={() => activeMinutes && void copyMinutesText(activeMinutes)}
          />
        </>
      )}
    </div>
  );
}
