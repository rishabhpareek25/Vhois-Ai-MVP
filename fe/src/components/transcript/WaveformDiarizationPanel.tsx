import { useCallback, useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js";
import { IconChevronLeft, IconChevronRight, IconExpand, IconPause, IconPlay, IconScissors, IconZoomIn, IconZoomOut } from "../icons/Icons";
import { getSpeakerColor, speakerRegionStyle } from "../../utils/speakerColors";
import { formatTime } from "../../utils/time";
import type { TranscriptSegment, UnassignedRange } from "../../types/recording";
import { DRAFT_UNASSIGNED_PREFIX } from "../../utils/recordingAdapters";
import { WaveformLoader } from "./WaveformLoader";
import { usePreferences } from "../../context/PreferencesContext";
import {
  setupDragSelection,
  useWaveformRegionSync,
  type WaveformRegionHandlers,
} from "../../hooks/useWaveformRegionSync";

function readWaveColors() {
  const s = getComputedStyle(document.documentElement);
  return {
    waveColor: s.getPropertyValue("--wave-color").trim() || "rgba(26,111,212,0.38)",
    progressColor: s.getPropertyValue("--wave-progress").trim() || "rgba(21,87,173,0.72)",
    cursorColor: s.getPropertyValue("--wave-cursor").trim() || "#1557AD",
  };
}

const ZOOM_MIN = 10;
const ZOOM_MAX = 220;
const ZOOM_DEFAULT = 50;
const ZOOM_WHEEL_STEP = 6;
const PAN_STEP_RATIO = 0.38;
const SEEK_MATCH_EPS = 0.08;
const EXTERNAL_SYNC_EPS = 0.25;

type Props = {
  audioUrl?: string;
  segments: TranscriptSegment[];
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  selectedSegmentId: string | null;
  activeSegmentId: string | null;
  canSplit?: boolean;
  expanded: boolean;
  compact?: boolean;
  onToggleExpand: () => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSelectSegment: (id: string) => void;
  onSplitAtPlayhead?: () => void;
  audioLoading?: boolean;
  unassignedRanges?: UnassignedRange[];
  selectedUnassignedId?: string | null;
  onSelectUnassigned?: (id: string) => void;
  onUnassignedRangeChange?: (id: string, start: number, end: number) => void;
  onAddManualUnassigned?: (range: UnassignedRange) => void;
  onAssignUnassignedDrop?: (rangeId: string, speakerId: string) => void;
  onAssignDropTarget?: (speakerId: string | null) => void;
};

function FallbackTimeline({
  segments,
  unassignedRanges,
  duration,
  currentTime,
  selectedSegmentId,
  selectedUnassignedId,
  activeSegmentId,
  expanded,
  compact,
  zoom,
  onSelectSegment,
  onSelectUnassigned,
}: {
  segments: TranscriptSegment[];
  unassignedRanges: UnassignedRange[];
  duration: number;
  currentTime: number;
  selectedSegmentId: string | null;
  selectedUnassignedId: string | null;
  activeSegmentId: string | null;
  expanded: boolean;
  compact?: boolean;
  zoom: number;
  onSelectSegment: (id: string) => void;
  onSelectUnassigned: (id: string) => void;
}) {
  const total = duration || segments.reduce((m, s) => Math.max(m, s.end), 0) || 1;
  const trackWidth = `${Math.max(100, (zoom / ZOOM_DEFAULT) * 100)}%`;

  return (
    <div className={`tx-fallback ${compact ? "compact" : ""} ${expanded ? "expanded" : ""}`}>
      <div className="tx-fallback-ruler">
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (
          <span key={p} style={{ left: `${p * 100}%` }}>
            {formatTime(total * p)}
          </span>
        ))}
      </div>
      <div className="tx-fallback-scroll">
        <div className="tx-fallback-track" style={{ minWidth: trackWidth }}>
          {unassignedRanges.map((gap) => {
            const left = (gap.start / total) * 100;
            const width = Math.max(((gap.end - gap.start) / total) * 100, 0.15);
            const selected = selectedUnassignedId === gap.id;
            return (
              <button
                key={gap.id}
                type="button"
                className={`tx-fallback-region tx-fallback-unassigned ${selected ? "selected" : ""}`}
                style={{ left: `${left}%`, width: `${width}%` }}
                title="Unassigned audio — click to assign a speaker"
                onClick={() => onSelectUnassigned(gap.id)}
              />
            );
          })}
          {segments.map((seg) => {
            const left = (seg.start / total) * 100;
            const width = Math.max(((seg.end - seg.start) / total) * 100, 0.15);
            const color = getSpeakerColor(seg.speakerId);
            const selected = selectedSegmentId === seg.id;
            const active = activeSegmentId === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                className={`tx-fallback-region ${selected ? "selected" : ""} ${active ? "active" : ""}`}
                style={{
                  left: `${left}%`,
                  width: `${width}%`,
                  ...speakerRegionStyle(color, selected || active),
                }}
                title={seg.speakerLabel}
                onClick={() => onSelectSegment(seg.id)}
              />
            );
          })}
          <div className="tx-fallback-playhead" style={{ left: `${(currentTime / total) * 100}%` }} />
        </div>
      </div>
      <p className="tx-fallback-note">Diarization timeline · scroll to zoom · audio waveform unavailable</p>
    </div>
  );
}

function canZoom(ws: WaveSurfer | null): ws is WaveSurfer {
  return Boolean(ws?.getDecodedData());
}

function safeZoom(ws: WaveSurfer | null, level: number) {
  if (!canZoom(ws)) return;
  try {
    ws.zoom(level);
  } catch {
    /* WaveSurfer throws if decode is not finished yet */
  }
}

export function WaveformDiarizationPanel({
  audioUrl,
  segments,
  duration,
  currentTime,
  isPlaying,
  selectedSegmentId,
  activeSegmentId,
  expanded,
  compact,
  onToggleExpand,
  onTogglePlay,
  onSeek,
  onSelectSegment,
  onSplitAtPlayhead,
  canSplit = false,
  audioLoading,
  unassignedRanges = [],
  selectedUnassignedId = null,
  onSelectUnassigned,
  onUnassignedRangeChange,
  onAddManualUnassigned,
  onAssignUnassignedDrop,
  onAssignDropTarget,
}: Props) {
  const { theme } = usePreferences();
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const handlersRef = useRef<WaveformRegionHandlers>({
    onSelectSegment: () => {},
    onSelectUnassigned: () => {},
    onUnassignedRangeChange: () => {},
    onAddManualUnassigned: () => {},
    onAssignDropTarget: () => {},
    onAssignUnassignedDrop: () => {},
  });
  const seekSourceRef = useRef<"waveform" | "external" | null>(null);
  const onSeekRef = useRef(onSeek);
  const waveReadyRef = useRef(false);
  const loadGenRef = useRef(0);
  const [waveReady, setWaveReady] = useState(false);
  const [waveFailed, setWaveFailed] = useState(false);
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);

  handlersRef.current = {
    onSelectSegment,
    onSelectUnassigned: (id) => onSelectUnassigned?.(id),
    onUnassignedRangeChange: (id, start, end) => onUnassignedRangeChange?.(id, start, end),
    onAddManualUnassigned: (range) => onAddManualUnassigned?.(range),
    onAssignDropTarget: (speakerId) => onAssignDropTarget?.(speakerId),
    onAssignUnassignedDrop: (rangeId, speakerId) => onAssignUnassignedDrop?.(rangeId, speakerId),
  };
  onSeekRef.current = onSeek;
  waveReadyRef.current = waveReady;

  useWaveformRegionSync(
    regionsRef,
    waveReady,
    segments,
    unassignedRanges,
    { selectedSegmentId, selectedUnassignedId, activeSegmentId },
    handlersRef
  );

  const applyZoom = useCallback((next: number) => {
    const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next));
    setZoom(clamped);
    safeZoom(wsRef.current, clamped);
    return clamped;
  }, []);

  const zoomBy = useCallback((delta: number) => {
    setZoom((z) => {
      const next = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z + delta));
      safeZoom(wsRef.current, next);
      return next;
    });
  }, []);

  const panWave = useCallback((direction: -1 | 1) => {
    const ws = wsRef.current;
    if (ws && waveReadyRef.current && canZoom(ws)) {
      const step = Math.max(96, (ws.getWidth() || viewportRef.current?.clientWidth || 240) * PAN_STEP_RATIO);
      ws.setScroll(Math.max(0, ws.getScroll() + direction * step));
      return;
    }

    const viewport = viewportRef.current;
    if (!viewport) return;
    const fallbackScroll = viewport.querySelector<HTMLElement>(".tx-fallback-scroll");
    const target = fallbackScroll ?? viewport;
    const step = Math.max(96, target.clientWidth * PAN_STEP_RATIO);
    target.scrollBy({ left: direction * step, behavior: "smooth" });
  }, []);

  const destroyWave = useCallback(() => {
    wsRef.current?.destroy();
    wsRef.current = null;
    regionsRef.current = null;
    waveReadyRef.current = false;
    setWaveReady(false);
  }, []);

  const loadWave = useCallback(async (ws: WaveSurfer, url: string, gen: number) => {
    if (url.startsWith("blob:")) {
      const res = await fetch(url);
      if (!res.ok) throw new Error("blob fetch failed");
      const blob = await res.blob();
      if (gen !== loadGenRef.current) return;
      await ws.loadBlob(blob);
      return;
    }
    await ws.load(url);
  }, []);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  // WaveSurfer lifecycle: create once per audio URL / layout, register plugins + listeners here.
  useEffect(() => {
    if (!audioUrl || !containerRef.current) return;

    const gen = ++loadGenRef.current;
    setWaveFailed(false);
    seekSourceRef.current = null;
    wsRef.current?.destroy();
    wsRef.current = null;
    regionsRef.current = null;
    waveReadyRef.current = false;
    setWaveReady(false);

    const regions = RegionsPlugin.create();
    regionsRef.current = regions;

    const media = document.createElement("audio");
    media.crossOrigin = "anonymous";
    media.preload = "auto";

    const colors = readWaveColors();
    const ws = WaveSurfer.create({
      container: containerRef.current,
      media,
      height: expanded ? (compact ? 128 : 168) : compact ? 64 : 96,
      waveColor: colors.waveColor,
      progressColor: colors.progressColor,
      cursorColor: colors.cursorColor,
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 3,
      normalize: true,
      minPxPerSec: ZOOM_DEFAULT,
      plugins: [regions],
    });

    wsRef.current = ws;

    const teardownDragSelect = setupDragSelection(regions, handlersRef, DRAFT_UNASSIGNED_PREFIX);

    const offReady = ws.on("ready", () => {
      if (gen !== loadGenRef.current) return;
      waveReadyRef.current = true;
      setWaveReady(true);
      safeZoom(ws, zoomRef.current);
    });
    const offError = ws.on("error", () => {
      if (gen !== loadGenRef.current) return;
      setWaveFailed(true);
    });
    const offInteraction = ws.on("interaction", () => {
      seekSourceRef.current = "waveform";
      onSeekRef.current(ws.getCurrentTime());
    });

    void loadWave(ws, audioUrl, gen).catch(() => {
      if (gen !== loadGenRef.current) return;
      setWaveFailed(true);
    });

    return () => {
      loadGenRef.current += 1;
      offReady();
      offError();
      offInteraction();
      teardownDragSelect();
      destroyWave();
    };
  }, [audioUrl, expanded, compact, destroyWave, theme, loadWave]);

  useEffect(() => {
    if (!waveReady) return;
    safeZoom(wsRef.current, zoom);
  }, [zoom, waveReady]);

  // Sync playhead from React only when the seek did not originate from the waveform.
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !waveReady) return;

    if (seekSourceRef.current === "waveform") {
      if (Math.abs(ws.getCurrentTime() - currentTime) < SEEK_MATCH_EPS) {
        seekSourceRef.current = null;
      }
      return;
    }

    const diff = Math.abs(ws.getCurrentTime() - currentTime);
    if (diff > EXTERNAL_SYNC_EPS) {
      seekSourceRef.current = "external";
      ws.setTime(currentTime);
      seekSourceRef.current = null;
    }
  }, [currentTime, waveReady]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !waveReady) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? ZOOM_WHEEL_STEP : -ZOOM_WHEEL_STEP;
      zoomBy(delta);
    };

    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [zoomBy, waveReady]);

  const total = duration || 0;
  const showFallback = (!audioUrl && !audioLoading) || waveFailed;
  const showWaveLoader = Boolean(audioLoading) || (Boolean(audioUrl) && !waveReady && !waveFailed);
  const zoomPct = Math.round((zoom / ZOOM_DEFAULT) * 100);

  return (
    <div className={`tx-wave-panel ${expanded ? "expanded" : ""} ${compact ? "compact" : ""}`}>
      <div className="tx-wave-toolbar">
        <div className="tx-wave-transport">
          <button type="button" className="tx-wave-btn" aria-label={isPlaying ? "Pause" : "Play"} onClick={onTogglePlay}>
            {isPlaying ? <IconPause size={16} /> : <IconPlay size={16} />}
          </button>
          <span className="tx-wave-time">
            {formatTime(currentTime)} / {formatTime(total)}
          </span>
          {onSplitAtPlayhead && (
            <button
              type="button"
              className={`tx-wave-btn tx-wave-split ${canSplit ? "" : "disabled"}`}
              aria-label={canSplit ? `Split at ${formatTime(currentTime)}` : "Scrub inside a segment to split"}
              title={canSplit ? `Split at ${formatTime(currentTime)}` : "Scrub inside a segment to split"}
              disabled={!canSplit}
              onClick={onSplitAtPlayhead}
            >
              <IconScissors size={15} />
            </button>
          )}
        </div>
        <div className="tx-wave-tools">
          {!showFallback && waveReady && (
            <>
              <button type="button" className="tx-wave-btn" aria-label="Zoom out" onClick={() => zoomBy(-15)}>
                <IconZoomOut size={14} />
              </button>
              <button type="button" className="tx-wave-btn" aria-label="Fit to view" onClick={() => applyZoom(ZOOM_DEFAULT)}>
                Fit
              </button>
              <button type="button" className="tx-wave-btn" aria-label="Zoom in" onClick={() => zoomBy(15)}>
                <IconZoomIn size={14} />
              </button>
              <span className="tx-wave-zoom-label" title="Scroll over waveform to zoom">
                {zoomPct}%
              </span>
            </>
          )}
          <button type="button" className="tx-wave-btn" aria-label={expanded ? "Collapse waveform" : "Expand waveform"} onClick={onToggleExpand}>
            <IconExpand size={14} />
          </button>
        </div>
      </div>

      {!showFallback && waveReady && (
        <p className="tx-wave-canvas-hint">Drag on the waveform to select a section, then assign it to a speaker.</p>
      )}

      <div className="tx-wave-viewport-wrap">
        <div
          className="tx-wave-viewport"
          ref={viewportRef}
          title={waveReady ? "Scroll to zoom in or out" : undefined}
          aria-label="Waveform timeline — scroll to zoom"
        >
          {showFallback ? (
            <FallbackTimeline
              segments={segments}
              unassignedRanges={unassignedRanges}
              duration={duration}
              currentTime={currentTime}
              selectedSegmentId={selectedSegmentId}
              selectedUnassignedId={selectedUnassignedId}
              activeSegmentId={activeSegmentId}
              expanded={expanded}
              compact={compact}
              zoom={zoom}
              onSelectSegment={onSelectSegment}
              onSelectUnassigned={(id) => onSelectUnassigned?.(id)}
            />
          ) : (
            <div className="tx-wave-stage">
              {audioUrl && (
                <div className={`tx-wave-container ${showWaveLoader ? "tx-wave-container-loading" : ""}`} ref={containerRef} />
              )}
              {showWaveLoader && (
                <WaveformLoader
                  compact={compact}
                  expanded={expanded}
                  label={audioLoading || !audioUrl ? "Fetching audio…" : "Rendering waveform…"}
                />
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className="tx-wave-pan tx-wave-pan-left"
          aria-label="Scroll timeline left"
          title="Scroll left"
          onClick={() => panWave(-1)}
        >
          <IconChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="tx-wave-pan tx-wave-pan-right"
          aria-label="Scroll timeline right"
          title="Scroll right"
          onClick={() => panWave(1)}
        >
          <IconChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
