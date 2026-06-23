import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import { useAudioController } from "../../hooks/useAudioController";
import { useTranscriptSearch } from "../../hooks/useTranscriptSearch";
import type { Recording, TranscriptSegment, UnassignedRange } from "../../types/recording";
import {
  canSplitSegmentAt,
  clipRangeToUnassignedSpace,
  collectSpeakerRoster,
  computeDurationFromSegments,
  computeSpeakerTalkTimes,
  countSegmentDiffs,
  createSegmentFromUnassignedRange,
  findSegmentAtTime,
  normalizeSpeakers,
  splitSegmentAt,
  withSpeakerLabels,
} from "../../utils/recordingAdapters";
import { Loader } from "../Loader";
import { WaveformDiarizationPanel } from "./WaveformDiarizationPanel";
import { SpeakerChips } from "./SpeakerChips";
import { TranscriptTimeline, TranscriptSearchBar } from "./TranscriptTimeline";
import { TranscriptInspector } from "./TranscriptInspector";
import { SpeakerNamesPanel, type SpeakerSaveStatus } from "./SpeakerNamesPanel";
import { TranscriptRail } from "./TranscriptRail";
import { MobileSegmentInfoSheet } from "./MobileSegmentInfoSheet";
import { MobileSpeakerNamesSheet } from "./MobileSpeakerNamesSheet";
import { MobileTranscriptActionBar } from "./MobileTranscriptActionBar";
import { TranscriptSaveBar, type TranscriptSaveStatus } from "./TranscriptSaveBar";

const AUTO_SAVE_MS = 2500;

type Props = {
  recording: Recording;
  rawSegments: TranscriptSegment[];
  speakerMap: Record<string, string>;
  originalSpeakerMap: Record<string, string>;
  resetKey?: number;
  loading?: boolean;
  isProcessing?: boolean;
  audioLoading?: boolean;
  saving?: boolean;
  translating?: boolean;
  onTranslate?: () => void;
  onSpeakerNameChange: (speakerId: string, name: string) => void;
  onResetSpeakerName: (speakerId: string) => void;
  onAddSpeaker: () => void;
  onDeleteSpeaker: (speakerId: string) => void;
  onSaveTranscript: (segments: TranscriptSegment[], speakerMap: Record<string, string>) => Promise<void>;
};

export function TranscriptWorkspace({
  recording,
  rawSegments,
  speakerMap,
  originalSpeakerMap,
  resetKey = 0,
  loading,
  isProcessing,
  audioLoading,
  saving,
  translating,
  onTranslate,
  onSpeakerNameChange,
  onResetSpeakerName,
  onAddSpeaker,
  onDeleteSpeaker,
  onSaveTranscript,
}: Props) {
  const { isDesktop, isTablet, isMobile } = useBreakpoint();

  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [selectedUnassignedId, setSelectedUnassignedId] = useState<string | null>(null);
  const [manualUnassigned, setManualUnassigned] = useState<UnassignedRange[]>([]);
  const [assignDropSpeakerId, setAssignDropSpeakerId] = useState<string | null>(null);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isWaveformExpanded, setIsWaveformExpanded] = useState(false);
  const [isSegmentInfoOpen, setIsSegmentInfoOpen] = useState(false);
  const [isSpeakersOpen, setIsSpeakersOpen] = useState(false);
  const [structuralSegments, setStructuralSegments] = useState<TranscriptSegment[]>([]);
  const [playingSegmentId, setPlayingSegmentId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<TranscriptSaveStatus>("idle");
  const autoSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveInFlightRef = useRef(false);
  const selectionAnchorRef = useRef<number | null>(null);

  useEffect(() => {
    setStructuralSegments(rawSegments);
    setSaveStatus("idle");
  }, [resetKey, rawSegments]);

  useEffect(() => {
    setSelectedUnassignedId(null);
    setManualUnassigned([]);
  }, [resetKey]);

  const segments = useMemo(
    () => withSpeakerLabels(structuralSegments, speakerMap),
    [structuralSegments, speakerMap]
  );

  const audio = useAudioController({
    audioUrl: recording.audioUrl,
    segments,
  });

  const duration = recording.duration || audio.duration || computeDurationFromSegments(segments);
  const talkTimes = useMemo(() => computeSpeakerTalkTimes(segments), [segments]);

  const unassignedRanges = useMemo(
    () => [...manualUnassigned].sort((a, b) => a.start - b.start),
    [manualUnassigned]
  );

  const selectedUnassigned = useMemo(
    () => unassignedRanges.find((r) => r.id === selectedUnassignedId) ?? null,
    [unassignedRanges, selectedUnassignedId]
  );

  useEffect(() => {
    if (!selectionAnchorRef.current) return;
    const t = selectionAnchorRef.current;
    if (selectedSegmentId && segments.some((s) => s.id === selectedSegmentId)) return;
    if (selectedUnassignedId && unassignedRanges.some((r) => r.id === selectedUnassignedId)) return;

    const match = segments.find((s) => t >= s.start && t < s.end);
    if (match) {
      setSelectedUnassignedId(null);
      setSelectedSegmentId(match.id);
      return;
    }

    const gap = unassignedRanges.find((r) => t >= r.start && t < r.end);
    if (gap) {
      setSelectedSegmentId(null);
      setSelectedUnassignedId(gap.id);
    }
  }, [segments, unassignedRanges, selectedSegmentId, selectedUnassignedId]);

  const speakerFiltered = useMemo(() => {
    if (!activeSpeakerId) return segments;
    return segments.filter((s) => s.speakerId === activeSpeakerId);
  }, [segments, activeSpeakerId]);

  const { filtered: searchedSegments, matchCount, hasQuery } = useTranscriptSearch(
    speakerFiltered,
    searchQuery
  );

  const rosterIds = useMemo(
    () => collectSpeakerRoster(rawSegments, speakerMap),
    [rawSegments, speakerMap]
  );

  const speakers = useMemo(
    () => normalizeSpeakers(segments, speakerMap, rosterIds),
    [segments, speakerMap, rosterIds]
  );

  const selectedSegment = useMemo(
    () => segments.find((s) => s.id === selectedSegmentId) ?? null,
    [segments, selectedSegmentId]
  );

  const speakerNameChanges = useMemo(
    () =>
      Object.keys({ ...speakerMap, ...originalSpeakerMap }).filter(
        (id) => (speakerMap[id] ?? "").trim() !== (originalSpeakerMap[id] ?? "").trim()
      ).length,
    [speakerMap, originalSpeakerMap]
  );

  const segmentChangeCount = useMemo(
    () => countSegmentDiffs(rawSegments, structuralSegments),
    [rawSegments, structuralSegments]
  );
  const changeCount = speakerNameChanges + segmentChangeCount;
  const isDirty = changeCount > 0;

  const handleSave = useCallback(
    async () => {
      if (!isDirty || saveInFlightRef.current) return;
      if (autoSaveRef.current) {
        clearTimeout(autoSaveRef.current);
        autoSaveRef.current = null;
      }
      saveInFlightRef.current = true;
      setSaveStatus("saving");
      try {
        const rosterMap: Record<string, string> = {};
        for (const id of rosterIds) rosterMap[id] = speakerMap[id] ?? "";
        await onSaveTranscript(segments, rosterMap);
        setSaveStatus("saved");
        window.setTimeout(() => setSaveStatus("idle"), 2200);
      } catch {
        setSaveStatus("error");
      } finally {
        saveInFlightRef.current = false;
      }
    },
    [isDirty, onSaveTranscript, rosterIds, segments, speakerMap]
  );

  useEffect(() => {
    if (!isDirty) {
      setSaveStatus((s) => (s === "dirty" || s === "error" ? "idle" : s));
      return;
    }
    setSaveStatus((s) => (s === "saving" || s === "saved" ? s : "dirty"));
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    autoSaveRef.current = setTimeout(() => {
      void handleSave();
    }, AUTO_SAVE_MS);
    return () => {
      if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    };
  }, [isDirty, handleSave]);

  const handleSelectSegment = useCallback((segmentId: string) => {
    setSelectedUnassignedId(null);
    setSelectedSegmentId(segmentId);
    const seg = segments.find((s) => s.id === segmentId);
    if (seg) {
      selectionAnchorRef.current = seg.start;
      audio.seek(seg.start);
    }
  }, [segments, audio]);

  const handleSelectUnassigned = useCallback(
    (rangeId: string) => {
      setSelectedSegmentId(null);
      setSelectedUnassignedId(rangeId);
      const gap = unassignedRanges.find((r) => r.id === rangeId);
      if (gap) {
        selectionAnchorRef.current = gap.start;
        audio.seek(gap.start);
      }
      if (isMobile) setIsSegmentInfoOpen(true);
    },
    [unassignedRanges, audio, isMobile]
  );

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

  const handleAssignUnassigned = useCallback(
    (rangeId: string, speakerId: string) => {
      const range = unassignedRanges.find((r) => r.id === rangeId);
      if (!range) return;
      setStructuralSegments((prev) => createSegmentFromUnassignedRange(prev, range, speakerId, speakerMap));
      setManualUnassigned((prev) => prev.filter((r) => r.id !== rangeId));
      setSelectedUnassignedId(null);
      setAssignDropSpeakerId(null);
    },
    [unassignedRanges, speakerMap]
  );

  const handleUnassignedRangeChange = useCallback(
    (rangeId: string, start: number, end: number) => {
      const clipped = clipRangeToUnassignedSpace(start, end, structuralSegments, duration);
      if (!clipped.length) {
        setManualUnassigned((prev) => prev.filter((r) => r.id !== rangeId));
        if (selectedUnassignedId === rangeId) setSelectedUnassignedId(null);
        return;
      }
      const next = clipped[0];
      setManualUnassigned((prev) =>
        prev.map((r) => (r.id === rangeId ? { ...r, start: next.start, end: next.end } : r))
      );
      if (selectedUnassignedId === rangeId) {
        selectionAnchorRef.current = next.start;
      }
    },
    [structuralSegments, duration, selectedUnassignedId]
  );

  const handleAddManualUnassigned = useCallback(
    (range: UnassignedRange) => {
      const clipped = clipRangeToUnassignedSpace(range.start, range.end, structuralSegments, duration);
      if (!clipped.length) return;
      setManualUnassigned((prev) => [...prev, { ...clipped[0], id: range.id }]);
    },
    [structuralSegments, duration]
  );

  const handleAssignSpeaker = useCallback((segmentId: string, speakerId: string) => {
    setStructuralSegments((prev) =>
      prev.map((s) => (s.id === segmentId ? { ...s, speakerId } : s))
    );
  }, []);

  const handleUpdateText = useCallback((segmentId: string, text: string) => {
    setStructuralSegments((prev) => prev.map((s) => (s.id === segmentId ? { ...s, text } : s)));
  }, []);

  const handleSplitAtPlayhead = useCallback(() => {
    const time = audio.currentTime;
    const segId =
      selectedSegmentId ?? findSegmentAtTime(segments, time)?.id ?? null;
    if (!segId) return;
    const result = splitSegmentAt(structuralSegments, segId, time, speakerMap);
    if (!result) return;
    setStructuralSegments(result.segments);
    selectionAnchorRef.current = time;
    setSelectedSegmentId(result.newSegmentId);
  }, [selectedSegmentId, segments, structuralSegments, audio, speakerMap]);

  const handleOpenSegmentInfo = useCallback((segmentId: string) => {
    setSelectedSegmentId(segmentId);
    setIsSegmentInfoOpen(true);
  }, []);

  const handleFocusSpeaker = useCallback((speakerId: string | null) => {
    setActiveSpeakerId(speakerId);
  }, []);

  const handleDeleteSpeaker = useCallback(
    (speakerId: string) => {
      const count = segments.filter((s) => s.speakerId === speakerId).length;
      if (count > 0) return;
      if (!window.confirm("Remove this speaker from the roster?")) return;
      onDeleteSpeaker(speakerId);
    },
    [segments, onDeleteSpeaker]
  );

  const handleWaveSeek = useCallback(
    (time: number) => {
      audio.seek(time);
      const seg = findSegmentAtTime(segments, time);
      if (seg) {
        setSelectedUnassignedId(null);
        setSelectedSegmentId(seg.id);
        selectionAnchorRef.current = time;
        return;
      }
      const gap = unassignedRanges.find((r) => time >= r.start && time < r.end);
      if (gap) {
        setSelectedSegmentId(null);
        setSelectedUnassignedId(gap.id);
        selectionAnchorRef.current = time;
      }
    },
    [audio, segments, unassignedRanges]
  );

  const handleSelectWaveSegment = useCallback(
    (id: string) => {
      handleSelectSegment(id);
      if (isMobile) setIsSegmentInfoOpen(true);
    },
    [handleSelectSegment, isMobile]
  );

  const splitTarget = useMemo(() => {
    if (selectedSegment) return selectedSegment;
    return findSegmentAtTime(segments, audio.currentTime);
  }, [selectedSegment, segments, audio.currentTime]);

  const canSplitAtPlayhead = useMemo(
    () => (splitTarget ? canSplitSegmentAt(splitTarget, audio.currentTime) : false),
    [splitTarget, audio.currentTime]
  );

  const segmentInspectorProps = {
    selectedSegment: selectedUnassigned ? null : (selectedSegment ?? splitTarget),
    selectedUnassigned,
    speakers,
    rosterIds,
    currentTime: audio.currentTime,
    onAssignSpeaker: handleAssignSpeaker,
    onAssignUnassigned: handleAssignUnassigned,
    onAddSpeaker,
    onPlaySegment: handlePlaySegment,
    onPlayRange: (start: number, end: number) => void audio.playRange(start, end),
    onUpdateText: handleUpdateText,
    onSplitAtPlayhead: handleSplitAtPlayhead,
  };

  const panelSaveStatus: SpeakerSaveStatus =
    saveStatus === "saving" || saving ? "saving" : saveStatus === "saved" ? "saved" : saveStatus === "error" ? "error" : "idle";

  const speakerNamesProps = {
    speakers,
    speakerNames: speakerMap,
    originalNames: originalSpeakerMap,
    talkTimes,
    activeSpeakerId,
    saveStatus: panelSaveStatus,
    saving: saving || saveStatus === "saving",
    onNameChange: onSpeakerNameChange,
    onSaveAll: () => void handleSave(),
    onReset: onResetSpeakerName,
    onFocusSpeaker: handleFocusSpeaker,
    onAddSpeaker,
    onDeleteSpeaker: handleDeleteSpeaker,
  };

  if (loading) {
    return <Loader label={isProcessing ? "Transcribing your audio…" : "Loading transcript workspace…"} />;
  }

  if (isProcessing && !segments.length) {
    return <Loader label="Transcribing your audio…" />;
  }

  if (!segments.length && !rawSegments.length) {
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
      <TranscriptSaveBar
        status={saveStatus === "idle" && isDirty ? "dirty" : saveStatus}
        changeCount={changeCount}
        onSave={() => void handleSave()}
        onTranslate={onTranslate ? () => void onTranslate() : undefined}
        translating={translating}
        canTranslate={segments.length > 0 && !isProcessing}
      />

      <div className={`tx-workspace-grid ${showRightRail ? "with-rail" : ""} ${showStackedPanels ? "tablet" : ""}`}>
        <div className="tx-workspace-main">
          <WaveformDiarizationPanel
            audioUrl={recording.audioUrl}
            segments={segments}
            duration={duration}
            currentTime={audio.currentTime}
            isPlaying={audio.isPlaying}
            selectedSegmentId={selectedSegmentId}
            selectedUnassignedId={selectedUnassignedId}
            activeSegmentId={audio.activeSegmentId ?? playingSegmentId}
            expanded={isWaveformExpanded}
            compact={isMobile}
            onToggleExpand={() => setIsWaveformExpanded((v) => !v)}
            onTogglePlay={audio.toggle}
            onSeek={handleWaveSeek}
            onSelectSegment={handleSelectWaveSegment}
            onSelectUnassigned={handleSelectUnassigned}
            onUnassignedRangeChange={handleUnassignedRangeChange}
            onAddManualUnassigned={handleAddManualUnassigned}
            onAssignUnassignedDrop={handleAssignUnassigned}
            onAssignDropTarget={setAssignDropSpeakerId}
            onSplitAtPlayhead={handleSplitAtPlayhead}
            canSplit={canSplitAtPlayhead}
            audioLoading={audioLoading}
            unassignedRanges={unassignedRanges}
          />

          <SpeakerChips
            speakers={speakers}
            activeSpeakerId={activeSpeakerId}
            assignDropSpeakerId={assignDropSpeakerId}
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
          <TranscriptRail
            inspector={<TranscriptInspector {...segmentInspectorProps} />}
            speakers={<SpeakerNamesPanel {...speakerNamesProps} />}
          />
        )}

        {showStackedPanels && (
          <div className="tx-workspace-stacked">
            <TranscriptInspector {...segmentInspectorProps} />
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
            {...segmentInspectorProps}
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
