import { useCallback, useEffect, useMemo, useState } from "react";
import { getRawJson } from "../../api/client";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import type { MomContent, TranscriptResponse } from "../../types";
import {
  DEFAULT_EXPORT_OPTIONS,
  type ExportDataKey,
  type ExportFormatKey,
  type ExportOptions,
  type ExportTimeRange,
} from "../../types/export";
import type { Recording, Speaker, TranscriptSegment } from "../../types/recording";
import { normalizeInsights } from "../../utils/insightsAdapters";
import { buildExportPayload } from "../../utils/exportBuilders";
import { buildDynamicExportCatalog, getDefaultSelectedKeys } from "../../utils/exportCatalog";
import { buildPreviewContent } from "../../utils/exportPreview";
import { downloadExport } from "../../utils/exportDownload";
import { ExportDataSelector } from "./ExportDataSelector";
import { ExportDownloadBar } from "./ExportDownloadBar";
import { TimeRangeSelector } from "./TimeRangeSelector";
import { ExportFormatSelector } from "./ExportFormatSelector";
import { ExportHeaderIntro } from "./ExportHeaderIntro";
import { ExportOptionsPanel } from "./ExportOptionsPanel";
import { ExportPreviewPanel } from "./ExportPreviewPanel";
import { MobileExportActionBar, MobilePreviewSheet } from "./mobile/MobileExportSheets";
import type { TimeRangePreset } from "./TimeRangeSelector";
import { Loader } from "../Loader";

type Props = {
  jobId: string;
  recording: Recording;
  transcript: TranscriptResponse | null;
  segments: TranscriptSegment[];
  speakers: Speaker[];
  mom: MomContent | null;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
};

export function ExportStudioTab({
  jobId,
  recording,
  transcript,
  segments,
  speakers,
  mom,
  onError,
  onSuccess,
}: Props) {
  const { isDesktop, isMobile } = useBreakpoint();
  const [selectedData, setSelectedData] = useState<ExportDataKey[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<ExportFormatKey>("pdf");
  const [previewFormat, setPreviewFormat] = useState<ExportFormatKey>("pdf");
  const [options, setOptions] = useState<ExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [timeRange, setTimeRange] = useState<ExportTimeRange>({ start: 0, end: recording.duration || 0 });
  const [timePreset, setTimePreset] = useState<TimeRangePreset>("full");
  const [rawJson, setRawJson] = useState<unknown | null>(null);
  const [rawLoading, setRawLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const exportInsights = useMemo(() => {
    if (!mom?.call_insights) return null;
    return normalizeInsights(mom, transcript);
  }, [mom, transcript]);

  const catalog = useMemo(
    () => buildDynamicExportCatalog(segments, speakers, mom, exportInsights, rawJson),
    [segments, speakers, mom, exportInsights, rawJson]
  );

  const duration = recording.duration || (segments.length ? segments[segments.length - 1].end : 0);

  useEffect(() => {
    setSelectedData((prev) => {
      const valid = new Set(catalog.filter((c) => c.available).map((c) => c.key));
      const kept = prev.filter((k) => valid.has(k));
      return kept.length ? kept : getDefaultSelectedKeys(catalog);
    });
  }, [catalog]);

  useEffect(() => {
    setTimeRange((prev) => ({ ...prev, end: duration }));
  }, [duration]);

  useEffect(() => {
    let cancelled = false;
    setRawLoading(true);
    void getRawJson(jobId)
      .then((res) => {
        if (!cancelled) setRawJson(res.data);
      })
      .catch(() => {
        if (!cancelled) setRawJson(null);
      })
      .finally(() => {
        if (!cancelled) setRawLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const exportPayload = useMemo(() => {
    if (!selectedData.length) return null;
    return buildExportPayload(
      recording,
      selectedData,
      options,
      timeRange,
      segments,
      speakers,
      mom,
      exportInsights,
      rawJson
    );
  }, [recording, selectedData, options, timeRange, segments, speakers, mom, exportInsights, rawJson]);

  const previewContent = useMemo(
    () => buildPreviewContent(exportPayload, previewFormat),
    [exportPayload, previewFormat]
  );

  const canExport = useMemo(() => {
    if (!selectedData.length) return false;
    return selectedData.some((k) => catalog.find((c) => c.key === k)?.available);
  }, [selectedData, catalog]);

  const applyTimePreset = useCallback(
    (preset: TimeRangePreset) => {
      setTimePreset(preset);
      const d = duration || 0;
      if (preset === "full") setTimeRange({ start: 0, end: d });
      else if (preset === "first5") setTimeRange({ start: 0, end: Math.min(300, d) });
      else if (preset === "last5") setTimeRange({ start: Math.max(0, d - 300), end: d });
    },
    [duration]
  );

  const toggleData = useCallback((key: ExportDataKey) => {
    if (!catalog.find((c) => c.key === key)?.available) return;
    setSelectedData((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }, [catalog]);

  const selectAll = useCallback(() => {
    setSelectedData(catalog.filter((c) => c.available).map((c) => c.key));
  }, [catalog]);

  const clearAll = useCallback(() => setSelectedData([]), []);

  const handleFormatSelect = useCallback((fmt: ExportFormatKey) => {
    setSelectedFormat(fmt);
    setPreviewFormat(fmt);
  }, []);

  const handleDownload = useCallback(async () => {
    if (!exportPayload || !canExport) return;
    setExporting(true);
    setExportError(null);
    try {
      await downloadExport(exportPayload, selectedFormat);
      onSuccess(`Export downloaded as ${selectedFormat.toUpperCase()}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Export failed";
      setExportError(msg);
      onError(msg);
    } finally {
      setExporting(false);
    }
  }, [exportPayload, canExport, selectedFormat, onSuccess, onError]);

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      onSuccess("Export link copied");
    } catch {
      onError("Could not copy link");
    }
  }, [onSuccess, onError]);

  if (rawLoading && !segments.length) {
    return (
      <div className="exp-studio loading">
        <Loader label="Loading export data…" />
      </div>
    );
  }

  const configPanel = (
    <div className="exp-config-panel">
      <ExportHeaderIntro />
      <ExportDataSelector
        catalog={catalog}
        selected={selectedData}
        onToggle={toggleData}
        onSelectAll={selectAll}
        onClearAll={clearAll}
      />
      <ExportFormatSelector selected={selectedFormat} onSelect={handleFormatSelect} />
      {isMobile && (
        <section className="exp-section">
          <TimeRangeSelector
            duration={duration}
            range={timeRange}
            preset={timePreset}
            onPresetChange={applyTimePreset}
            onRangeChange={(r) => {
              setTimePreset("custom");
              setTimeRange(r);
            }}
          />
        </section>
      )}
      <ExportOptionsPanel
        options={options}
        format={selectedFormat}
        hasInsights={Boolean(exportInsights)}
        onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
      />
      {isMobile && (
        <div className="exp-mobile-copy">
          <button type="button" className="exp-btn-secondary" onClick={() => void handleCopyLink()}>
            Copy link
          </button>
          <p className="exp-security-note">Export is secured and only accessible to you.</p>
        </div>
      )}
      {exportError && (
        <div className="exp-error-card" role="alert">
          <strong>Export failed</strong>
          <p>We could not prepare this file. Please try again or choose another format.</p>
          <div className="exp-error-actions">
            <button type="button" className="exp-btn-primary" onClick={() => void handleDownload()}>Retry</button>
            <button type="button" className="exp-btn-secondary" onClick={() => setExportError(null)}>Change format</button>
          </div>
        </div>
      )}
    </div>
  );

  const previewPanel = (
    <div className="exp-preview-wrap">
      <ExportPreviewPanel
        payload={exportPayload}
        previewContent={previewContent}
        previewFormat={previewFormat}
        onPreviewFormatChange={setPreviewFormat}
        onFullscreen={() => setFullscreen(true)}
      />
      {!isMobile && (
        <ExportDownloadBar
          format={selectedFormat}
          duration={duration}
          timeRange={timeRange}
          timePreset={timePreset}
          exporting={exporting}
          canExport={canExport}
          onPresetChange={applyTimePreset}
          onRangeChange={(r) => {
            setTimePreset("custom");
            setTimeRange(r);
          }}
          onDownload={() => void handleDownload()}
          onCopyLink={() => void handleCopyLink()}
        />
      )}
    </div>
  );

  return (
    <div className="exp-studio">
      <div className={`exp-studio-body ${isDesktop ? "with-preview" : ""}`}>
        {configPanel}
        {isDesktop && previewPanel}
        {!isDesktop && !isMobile && (
          <div className="exp-tablet-preview">{previewPanel}</div>
        )}
      </div>

      {isMobile && (
        <>
          <MobileExportActionBar
            format={selectedFormat}
            exporting={exporting}
            canExport={canExport}
            onPreview={() => setPreviewOpen(true)}
            onDownload={() => void handleDownload()}
          />
          <MobilePreviewSheet
            open={previewOpen}
            onClose={() => setPreviewOpen(false)}
            payload={exportPayload}
            previewContent={previewContent}
            previewFormat={previewFormat}
            onPreviewFormatChange={setPreviewFormat}
          />
        </>
      )}

      {fullscreen && (
        <div className="exp-fullscreen" role="dialog" aria-modal="true" aria-label="Preview fullscreen">
          <button type="button" className="exp-fullscreen-close" onClick={() => setFullscreen(false)} aria-label="Close">×</button>
          <ExportPreviewPanel
            payload={exportPayload}
            previewContent={previewContent}
            previewFormat={previewFormat}
            onPreviewFormatChange={setPreviewFormat}
          />
        </div>
      )}
    </div>
  );
}
