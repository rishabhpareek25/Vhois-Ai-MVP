import type { Speaker, TranscriptSegment, UnassignedRange } from "../../types/recording";
import { SegmentInfoPanel } from "./SegmentInfoPanel";
import { UnassignedRegionPanel } from "./UnassignedRegionPanel";

type Props = {
  selectedSegment: TranscriptSegment | null;
  selectedUnassigned: UnassignedRange | null;
  speakers: Speaker[];
  rosterIds: string[];
  currentTime: number;
  onAssignSpeaker: (segmentId: string, speakerId: string) => void;
  onAssignUnassigned: (rangeId: string, speakerId: string) => void;
  onAddSpeaker: () => void;
  onPlaySegment: (segmentId: string) => void;
  onPlayRange: (start: number, end: number) => void;
  onUpdateText: (segmentId: string, text: string) => void;
  onSplitAtPlayhead: () => void;
};

export function TranscriptInspector({
  selectedSegment,
  selectedUnassigned,
  speakers,
  rosterIds,
  currentTime,
  onAssignSpeaker,
  onAssignUnassigned,
  onAddSpeaker,
  onPlaySegment,
  onPlayRange,
  onUpdateText,
  onSplitAtPlayhead,
}: Props) {
  if (selectedUnassigned) {
    return (
      <UnassignedRegionPanel
        key={selectedUnassigned.id}
        range={selectedUnassigned}
        speakers={speakers}
        rosterIds={rosterIds}
        onAssign={onAssignUnassigned}
        onAddSpeaker={onAddSpeaker}
        onPlayRange={onPlayRange}
      />
    );
  }

  return (
    <SegmentInfoPanel
      selectedSegment={selectedSegment}
      speakers={speakers}
      currentTime={currentTime}
      onAssignSpeaker={onAssignSpeaker}
      onPlaySegment={onPlaySegment}
      onUpdateText={onUpdateText}
      onSplitAtPlayhead={onSplitAtPlayhead}
    />
  );
}
