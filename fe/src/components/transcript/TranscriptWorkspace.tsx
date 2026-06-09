import { useCallback, useEffect, useMemo, useState } from "react";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import { useAudioController } from "../../hooks/useAudioController";
import { useTranscriptSearch } from "../../hooks/useTranscriptSearch";
import type { Recording, SegmentOverride, TranscriptSegment } from "../../types/recording";
import {
  applySegmentOverrides,
  computeDurationFromSegments,
  computeSpeakerTalkTimes,
  normalizeSpeakers,
} from "../../utils/recordingAdapters";
import { Loader } from "../Loader";
import { WaveformDiarizationPanel } from "./WaveformDiarizationPanel";
import { SpeakerChips } from "./SpeakerChips";
import { TranscriptTimeline, TranscriptSearchBar } from "./TranscriptTimeline";
import { SegmentInfoPanel } from "./SegmentInfoPanel";
import { SpeakerNamesPanel, type SpeakerSaveStatus } from "./SpeakerNamesPanel";
import { MobileSegmentInfoSheet } from "./MobileSegmentInfoSheet";
import { MobileSpeakerNamesSheet } from "./MobileSpeakerNamesSheet";
import { MobileTranscriptActionBar } from "./MobileTranscriptActionBar";

type Props = {
  recording: Recording;
  rawSegments: TranscriptSegment[];
  speakerMap: Record<string, string>;
  originalSpeakerMap: Record<string, string>;
  loading?: boolean;
  isProcessing?: boolean;
  audioLoading?: boolean;
  speakersSaving?: boolean;
  onSpeakerNameChange: (speakerId: string, name: string) => void;
  onResetSpeakerName: (speakerId: string) => void;
  onSaveSpeakerNames: () => Promise<void>;
};

export function TranscriptWorkspace({
  recording,
  rawSegments,
  speakerMap,
  originalSpeakerMap,
  loading,
  isProcessing,
  audioLoading,
  speakersSaving,
  onSpeakerNameChange,
  onResetSpeakerName,
  onSaveSpeakerNames,
}: Props) {
  const { isDesktop, isTablet, isMobile } = useBreakpoint();

  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isWaveformExpanded, setIsWaveformExpanded] = useState(false);
  const [isSegmentInfoOpen, setIsSegmentInfoOpen] = useState(false);
  const [isSpeakersOpen, setIsSpeakersOpen] = useState(false);
  const [segmentOverrides, setSegmentOverrides] = useState<Record<string, SegmentOverride>>({});
  const [playingSegmentId, setPlayingSegmentId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SpeakerSaveStatus>("idle");

  const segments = useMemo(
    () => applySegmentOverrides(rawSegments, segmentOverrides, speakerMap),
    [rawSegments, segmentOverrides, speakerMap]
  );

  const duration = recording.duration || computeDurationFromSegments(segments);
  const talkTimes = useMemo(() => computeSpeakerTalkTimes(segments), [segments]);

  const speakerFiltered = useMemo(() => {
    if (!activeSpeakerId) return segments;
    return segments.filter((s) => s.speakerId === activeSpeakerId);
  }, [segments, activeSpeakerId]);

  const { filtered: searchedSegments, matchCount, hasQuery } = useTranscriptSearch(
    speakerFiltered,
    searchQuery
  );

  const speakers = useMemo(() => normalizeSpeakers(segments, speakerMap), [segments, speakerMap]);

  const selectedSegment = useMemo(
    () => segments.find((s) => s.id === selectedSegmentId) ?? null,
    [segments, selectedSegmentId]
  );

  const audio = useAudioController({
    audioUrl: recording.audioUrl,
    segments,
  });

  const handleSelectSegment = useCallback((segmentId: string) => {
    setSelectedSegmentId(segmentId);
    const seg = segments.find((s) => s.id === segmentId);
    if (seg) audio.seek(seg.start);
  }, [segments, audio]);

  const handlePlaySegment = useCallback(
    async (segmentId: string) => {
      if (playingSegmentId === segmentId && audio.isPlaying) {
        audio.pause();
        setPlayingSegmentId(null);
        return;
      }
      setPlayingSegmentId(segmentId);
      setSelectedSegmentId(segmentId);
      await audio.playSegment(segmentId);
    },
    [audio, playingSegmentId]
  );

  useEffect(() => {
    if (!audio.isPlaying && playingSegmentId) {
      setPlayingSegmentId(null);
    }
  }, [audio.isPlaying, playingSegmentId]);

  const handleAssignSpeaker = useCallback((segmentId: string, speakerId: string) => {
    setSegmentOverrides((prev) => ({
      ...prev,
      [segmentId]: { ...prev[segmentId], speakerId },
    }));
  }, []);

  const handleUpdateText = useCallback((segmentId: string, text: string) => {
    setSegmentOverrides((prev) => ({
      ...prev,
      [segmentId]: { ...prev[segmentId], text },
    }));
  }, []);

  const handleOpenSegmentInfo = useCallback((segmentId: string) => {
    setSelectedSegmentId(segmentId);
    setIsSegmentInfoOpen(true);
  }, []);

  const handleFocusSpeaker = useCallback((speakerId: string | null) => {
    setActiveSpeakerId(speakerId);
  }, []);

  const handleSaveSpeakerNames = useCallback(async () => {
    setSaveStatus("saving");
    try {
      await onSaveSpeakerNames();
      setSaveStatus("saved");
      window.setTimeout(() => setSaveStatus("idle"), 2200);
    } catch {
      setSaveStatus("error");
    }
  }, [onSaveSpeakerNames]);

  const speakerNamesProps = {
    speakers,
    speakerNames: speakerMap,
    originalNames: originalSpeakerMap,
    talkTimes,
    activeSpeakerId,
    saveStatus,
    saving: speakersSaving || saveStatus === "saving",
    onNameChange: onSpeakerNameChange,
    onSaveAll: () => void handleSaveSpeakerNames(),
    onReset: onResetSpeakerName,
    onFocusSpeaker: handleFocusSpeaker,
  };

  if (loading) {
    return <Loader label={isProcessing ? "Transcribing your audio…" : "Loading transcript workspace…"} />;
  }

  if (isProcessing && !segments.length) {
    return <Loader label="Transcribing your audio…" />;
  }

  if (!segments.length) {
    return (
      <div className="tx-empty-state">
        <p className="tx-empty-title">No transcript yet</p>
        <p className="tx-empty-hint">
          {isProcessing
            ? "Transcription is in progress. Segments will appear here when ready."
            : "Transcript unavailable for this recording."}
        </p>
      </div>
    );
  }

  const showRightRail = isDesktop;
  const showStackedPanels = isTablet && !isMobile;

  return (
    <div className="tx-workspace">
      <div className={`tx-workspace-grid ${showRightRail ? "with-rail" : ""} ${showStackedPanels ? "tablet" : ""}`}>
        <div className="tx-workspace-main">
          <WaveformDiarizationPanel
            audioUrl={recording.audioUrl}
            segments={segments}
            duration={duration}
            currentTime={audio.currentTime}
            isPlaying={audio.isPlaying}
            selectedSegmentId={selectedSegmentId}
            activeSegmentId={audio.activeSegmentId ?? playingSegmentId}
            expanded={isWaveformExpanded}
            compact={isMobile}
            onToggleExpand={() => setIsWaveformExpanded((v) => !v)}
            onTogglePlay={audio.toggle}
            onSeek={audio.seek}
            onSelectSegment={(id) => {
              handleSelectSegment(id);
              if (isMobile) setIsSegmentInfoOpen(true);
            }}
            audioLoading={audioLoading}
          />

          <SpeakerChips
            speakers={speakers}
            activeSpeakerId={activeSpeakerId}
            onFilter={setActiveSpeakerId}
          />

          <TranscriptSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            resultCount={matchCount}
            hasQuery={hasQuery}
          />

          {hasQuery && matchCount === 0 ? (
            <p className="tx-empty">No segments match your search.</p>
          ) : (
            <TranscriptTimeline
              segments={searchedSegments}
              selectedSegmentId={selectedSegmentId}
              activeSegmentId={audio.activeSegmentId}
              playingSegmentId={playingSegmentId}
              searchQuery={searchQuery}
              onSelect={handleSelectSegment}
              onPlay={handlePlaySegment}
              onOpenDetails={handleOpenSegmentInfo}
            />
          )}
        </div>

        {showRightRail && (
          <aside className="tx-workspace-rail">
            <div className="tx-rail-panel tx-rail-inspector">
              <SegmentInfoPanel
                selectedSegment={selectedSegment}
                speakers={speakers}
                onAssignSpeaker={handleAssignSpeaker}
                onPlaySegment={handlePlaySegment}
                onUpdateText={handleUpdateText}
              />
            </div>
            <div className="tx-rail-panel tx-rail-speakers">
              <SpeakerNamesPanel {...speakerNamesProps} />
            </div>
          </aside>
        )}

        {showStackedPanels && (
          <div className="tx-workspace-stacked">
            <SegmentInfoPanel
              selectedSegment={selectedSegment}
              speakers={speakers}
              onAssignSpeaker={handleAssignSpeaker}
              onPlaySegment={handlePlaySegment}
              onUpdateText={handleUpdateText}
            />
            <SpeakerNamesPanel {...speakerNamesProps} />
          </div>
        )}
      </div>

      {isMobile && (
        <>
          <MobileTranscriptActionBar
            onInfo={() => setIsSegmentInfoOpen(true)}
            onSpeakers={() => setIsSpeakersOpen(true)}
          />
          <MobileSegmentInfoSheet
            open={isSegmentInfoOpen}
            onClose={() => setIsSegmentInfoOpen(false)}
            selectedSegment={selectedSegment}
            speakers={speakers}
            onAssignSpeaker={handleAssignSpeaker}
            onPlaySegment={handlePlaySegment}
            onUpdateText={handleUpdateText}
          />
          <MobileSpeakerNamesSheet
            open={isSpeakersOpen}
            onClose={() => setIsSpeakersOpen(false)}
            {...speakerNamesProps}
          />
        </>
      )}
    </div>
  );
}
