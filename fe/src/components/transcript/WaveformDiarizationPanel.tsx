import { useCallback, useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js";
import { IconExpand, IconPause, IconPlay, IconZoomIn, IconZoomOut } from "../icons/Icons";
import { getSpeakerColor, speakerRegionStyle } from "../../utils/speakerColors";
import { formatTime } from "../../utils/time";
import type { TranscriptSegment } from "../../types/recording";
import { WaveformLoader } from "./WaveformLoader";

const ZOOM_MIN = 10;
const ZOOM_MAX = 220;
const ZOOM_DEFAULT = 50;
const ZOOM_WHEEL_STEP = 6;

type Props = {
  audioUrl?: string;
  segments: TranscriptSegment[];
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  selectedSegmentId: string | null;
  activeSegmentId: string | null;
  expanded: boolean;
  compact?: boolean;
  onToggleExpand: () => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSelectSegment: (id: string) => void;
  audioLoading?: boolean;
};

function FallbackTimeline({
  segments,
  duration,
  currentTime,
  selectedSegmentId,
  activeSegmentId,
  expanded,
  compact,
  zoom,
  onSelectSegment,
}: {
  segments: TranscriptSegment[];
  duration: number;
  currentTime: number;
  selectedSegmentId: string | null;
  activeSegmentId: string | null;
  expanded: boolean;
  compact?: boolean;
  zoom: number;
  onSelectSegment: (id: string) => void;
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
  audioLoading,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const onSelectRef = useRef(onSelectSegment);
  const [waveReady, setWaveReady] = useState(false);
  const [waveFailed, setWaveFailed] = useState(false);
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const seekingRef = useRef(false);

  onSelectRef.current = onSelectSegment;

  const applyZoom = useCallback((next: number) => {
    const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next));
    setZoom(clamped);
    wsRef.current?.zoom(clamped);
    return clamped;
  }, []);

  const zoomBy = useCallback(
    (delta: number) => {
      setZoom((z) => {
        const next = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z + delta));
        wsRef.current?.zoom(next);
        return next;
      });
    },
    []
  );

  const destroyWave = useCallback(() => {
    wsRef.current?.destroy();
    wsRef.current = null;
    regionsRef.current = null;
    setWaveReady(false);
  }, []);

  useEffect(() => {
    if (!audioUrl || !containerRef.current || waveFailed) return;

    destroyWave();
    const regions = RegionsPlugin.create();
    regionsRef.current = regions;

    const ws = WaveSurfer.create({
      container: containerRef.current,
      height: expanded ? (compact ? 180 : 240) : compact ? 96 : 140,
      waveColor: "rgba(255,255,255,0.18)",
      progressColor: "rgba(129,140,248,0.85)",
      cursorColor: "#818cf8",
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true,
      minPxPerSec: zoom,
      plugins: [regions],
    });

    wsRef.current = ws;

    ws.on("ready", () => {
      setWaveReady(true);
      segments.forEach((seg) => {
        const color = getSpeakerColor(seg.speakerId);
        const region = regions.addRegion({
          id: seg.id,
          start: seg.start,
          end: seg.end,
          color: `${color}33`,
          drag: false,
          resize: false,
        });
        region.element?.style.setProperty("border", `1px solid ${color}66`);
        region.on("click", () => onSelectRef.current(seg.id));
      });
    });

    ws.on("error", () => setWaveFailed(true));
    ws.on("interaction", () => {
      seekingRef.current = true;
      onSeek(ws.getCurrentTime());
      setTimeout(() => {
        seekingRef.current = false;
      }, 100);
    });

    void ws.load(audioUrl).catch(() => setWaveFailed(true));

    return destroyWave;
  }, [audioUrl, expanded, compact, waveFailed, destroyWave]);

  useEffect(() => {
    if (audioUrl) setWaveFailed(false);
  }, [audioUrl]);

  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !waveReady) return;
    ws.zoom(zoom);
  }, [zoom, waveReady]);

  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !waveReady || seekingRef.current) return;
    const diff = Math.abs(ws.getCurrentTime() - currentTime);
    if (diff > 0.25) ws.setTime(currentTime);
  }, [currentTime, waveReady]);

  useEffect(() => {
    const regions = regionsRef.current;
    if (!regions) return;
    regions.getRegions().forEach((r) => {
      const segId = r.id;
      const color = getSpeakerColor(segments.find((s) => s.id === segId)?.speakerId ?? "");
      const selected = selectedSegmentId === segId;
      const active = activeSegmentId === segId;
      if (r.element) {
        Object.assign(r.element.style, speakerRegionStyle(color, selected || active));
      }
    });
  }, [selectedSegmentId, activeSegmentId, segments]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? ZOOM_WHEEL_STEP : -ZOOM_WHEEL_STEP;
      zoomBy(delta);
    };

    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [zoomBy, waveFailed, audioUrl]);

  const total = duration || 0;
  const showFallback = waveFailed || (!audioUrl && !audioLoading);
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
        </div>
        <div className="tx-wave-tools">
          {!showFallback && (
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

      <div
        className="tx-wave-viewport"
        ref={viewportRef}
        title="Scroll to zoom in or out"
        aria-label="Waveform timeline — scroll to zoom"
      >
        {showFallback ? (
          <FallbackTimeline
            segments={segments}
            duration={duration}
            currentTime={currentTime}
            selectedSegmentId={selectedSegmentId}
            activeSegmentId={activeSegmentId}
            expanded={expanded}
            compact={compact}
            zoom={zoom}
            onSelectSegment={onSelectSegment}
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
    </div>
  );
}
