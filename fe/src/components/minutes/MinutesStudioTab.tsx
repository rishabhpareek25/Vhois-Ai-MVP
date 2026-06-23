import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { generateCustomContent, generateMom, generateMomFormat, getMomVersions, getMomVersion } from "../../api/client";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import { useMomUserEditsSave } from "../../hooks/useMomUserEditsSave";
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
import { mergeMinutesWithUserEdits } from "../../utils/userEditsUtils";
import { getMomActionLabel, getTemplate } from "../../utils/minutesTemplates";
import { Loader } from "../Loader";
import { ContentSaveBar } from "../shared/ContentSaveBar";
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
  onSuccess?: (msg: string) => void;
};

const FORMAT_API_MAP = {
  whatsapp: "bullet_brief" as const,
  email: "email_recap" as const,
  press: "newspaper" as const,
};

const FORMAT_LABELS: Record<"whatsapp" | "email" | "press", string> = {
  whatsapp: "WhatsApp summary",
  email: "Email draft",
  press: "Press note",
};

export function MinutesStudioTab({
  jobId,
  fileName,
  existingMom,
  hasTranscript,
  awaitingTranscript,
  onMomUpdated,
  onError,
  onSuccess,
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

  const {
    userEdits,
    patchUserEdits,
    loadFromMom,
    saveStatus,
    handleSave,
  } = useMomUserEditsSave({
    jobId,
    versionId: activeVersionId,
    enabled: Boolean(activeVersionId && hasTranscript),
    onSaved: (updated) => onMomUpdated(updated),
    onError,
  });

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
    let mounted = true;
    getMomVersions(jobId).then((res) => {
      if (!mounted) return;
      if (res.versions && res.versions.length > 0) {
        setVersions(res.versions.map(v => ({
          id: v.id,
          version: v.version,
          createdAt: v.createdAt,
          minutes: normalizeMomToGenerated({ title: "Loading...", summary: "Loading..." } as any, buildMeta(v.id, v.version, v.createdAt, v.templateKey as MinutesTemplateKey, v.outputFormat as OutputFormatKey))
        })));
        if (!activeVersionId) {
          setActiveVersionId(res.versions[0].id);
        }
      } else if (existingMom && versions.length === 0) {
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
      }
    }).catch(console.error);
    return () => { mounted = false; };
  }, [jobId]);

  // Load the active version's actual content when selected
  useEffect(() => {
    if (!activeVersionId) return;
    const version = versions.find(v => v.id === activeVersionId);
    if (version && version.minutes.title === "Loading...") {
      getMomVersion(jobId, activeVersionId).then(res => {
        loadFromMom(res.mom.user_edits);
        setVersions(prev => prev.map(v => {
          if (v.id !== activeVersionId) return v;
          return {
            ...v,
            minutes: normalizeMomToGenerated(res.mom, buildMeta(v.id, v.version, v.createdAt, v.minutes.templateKey, v.minutes.outputFormat))
          };
        }));
      }).catch(console.error);
    }
  }, [activeVersionId, jobId, buildMeta, loadFromMom]);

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
      if (customPromptEnabled) {
        const trimmed = prompt.trim();
        if (!trimmed) {
          const msg = "Enter a custom prompt describing the section you want generated.";
          setError(msg);
          onError(msg);
          return;
        }
        const momResponse = await generateCustomContent(jobId, trimmed);
        const mom = momResponse.mom;
        onMomUpdated(mom);
        const targetVersionId = activeVersionId ?? versions[0]?.id ?? null;
        if (targetVersionId) {
          if (!activeVersionId) setActiveVersionId(targetVersionId);
          setVersions((prev) =>
            prev.map((v) => {
              if (v.id !== targetVersionId) return v;
              return {
                ...v,
                minutes: normalizeMomToGenerated(
                  mom,
                  buildMeta(v.id, v.version, v.createdAt, v.minutes.templateKey, v.minutes.outputFormat)
                ),
              };
            })
          );
        } else {
          const id = crypto.randomUUID();
          const createdAt = new Date().toISOString();
          const entry: MinutesVersionEntry = {
            id,
            version: "v1",
            createdAt,
            minutes: normalizeMomToGenerated(mom, buildMeta(id, "v1", createdAt, templateKey, outputFormat)),
          };
          setVersions([entry]);
          setActiveVersionId(id);
        }
        window.requestAnimationFrame(() => {
          outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        onSuccess?.("Custom section generated");
        return;
      }

      const momResponse = await generateMom(jobId, {
        templateKey,
        tone,
        audience,
        length,
        promptFormat,
        customPrompt: null,
        outputFormat,
        includeSummary: true,
        includeActionItems,
        includeDecisions,
        includeRisks: true,
        includeSpeakerInsights: includeNamedSpeakers,
        includeMeetingInsights: true,
        includeNamedSpeakers,
      });
      const mom = momResponse.mom;
      loadFromMom(mom.user_edits);
      const meta = momResponse.versionMeta;
      const vId = meta?.id ?? crypto.randomUUID();
      const vLabel = meta?.version ?? `v${versions.length + 1}`;
      const createdAt = meta?.createdAt ?? new Date().toISOString();
      const tpl = (meta?.templateKey as MinutesTemplateKey | undefined) ?? templateKey;
      const fmt = (meta?.outputFormat as OutputFormatKey | undefined) ?? outputFormat;

      const entry: MinutesVersionEntry = {
        id: vId,
        version: vLabel,
        createdAt,
        minutes: normalizeMomToGenerated(mom, buildMeta(vId, vLabel, createdAt, tpl, fmt)),
      };

      setVersions((prev) => [entry, ...prev]);
      setActiveVersionId(vId);

      onMomUpdated(mom);
      window.requestAnimationFrame(() => {
        outputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      onSuccess?.(`Minutes generated — ${getTemplate(tpl).label} (${vLabel})`);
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
    onSuccess,
    versions,
    activeVersionId,
    refreshActiveVersion,
    buildMeta,
  ]);

  const runGenerateFormat = useCallback(
    async (format: "whatsapp" | "email" | "press") => {
      if (!hasTranscript || formatGenerating) return;
      setFormatGenerating(format);
      setError(null);
      try {
        const momResponse = await generateMomFormat(jobId, FORMAT_API_MAP[format]);
        const mom = momResponse.mom;
        onMomUpdated(mom);
        if (activeVersionId) {
          refreshActiveVersion(mom);
        } else {
          // Fallback if no active version
          const id = crypto.randomUUID();
          const createdAt = new Date().toISOString();
          const entry: MinutesVersionEntry = {
            id,
            version: "v1",
            createdAt,
            minutes: normalizeMomToGenerated(mom, buildMeta(id, "v1", createdAt, templateKey, outputFormat)),
          };
          setVersions([entry]);
          setActiveVersionId(id);
        }
        onSuccess?.(`${FORMAT_LABELS[format]} generated`);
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
      templateKey,
      outputFormat,
      onError,
      onSuccess,
      buildMeta,
    ]
  );


  const handleCopy = useCallback(async () => {
    if (!activeMinutes) return;
    const merged = mergeMinutesWithUserEdits(activeMinutes, userEdits);
    await copyMinutesText(merged);
    onSuccess?.("Minutes copied to clipboard");
  }, [activeMinutes, userEdits, onSuccess]);

  const handleExport = useCallback(
    async (fmt: ExportFormat) => {
      if (!activeMinutes) return;
      const merged = mergeMinutesWithUserEdits(activeMinutes, userEdits);
      const name = fileName.replace(/\.[^.]+$/, "") || "minutes";
      await exportMinutes(merged, fmt, name);
      onSuccess?.(`Minutes exported as ${fmt.toUpperCase()}`);
    },
    [activeMinutes, userEdits, fileName, onSuccess]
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

  const showSidebar = isDesktop || isTablet;
  const hasGeneratedMinutes =
    versions.length > 0 && activeMinutes != null && activeMinutes.title !== "Loading...";
  const generateLabel = useMemo(
    () => getMomActionLabel(templateKey, hasGeneratedMinutes, customPromptEnabled),
    [templateKey, hasGeneratedMinutes, customPromptEnabled]
  );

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
            {hasGeneratedMinutes && (
              <ContentSaveBar
                status={saveStatus}
                label="minutes"
                onSave={() => void handleSave()}
              />
            )}
            <GeneratedMinutesPanel
              minutes={activeMinutes}
              userEdits={userEdits}
              onUserEditsChange={patchUserEdits}
              editsDisabled={generating || !activeVersionId}
              generating={generating}
              formatGenerating={formatGenerating}
              error={error}
              hasTranscript={hasTranscript}
              mobile={isMobile}
              generateLabel={generateLabel}
              onRegenerate={() => void runGenerate()}
              onCopy={() => void handleCopy()}
              onDownload={(fmt) => void handleExport(fmt)}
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
              hasMinutes={hasGeneratedMinutes}
              onSelectTemplate={handleSelectTemplate}
              onSelectFormat={setOutputFormat}
              onSelectVersion={setActiveVersionId}
              onExport={(fmt: ExportFormat) => void handleExport(fmt)}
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
            hasMinutes={hasGeneratedMinutes}
            onSelectTemplate={handleSelectTemplate}
            onSelectFormat={setOutputFormat}
            onSelectVersion={setActiveVersionId}
            onExport={(fmt) => void handleExport(fmt)}
            onCopy={() => void handleCopy()}
          />
        </>
      )}
    </div>
  );
}
