import { IconX } from "../icons/Icons";
import { TranscriptInspector } from "./TranscriptInspector";
import type { Speaker, TranscriptSegment, UnassignedRange } from "../../types/recording";

type Props = {
  open: boolean;
  onClose: () => void;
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

export function MobileSegmentInfoSheet({ open, onClose, ...panelProps }: Props) {
  if (!open) return null;

  return (
    <div className="tx-sheet-backdrop" onClick={onClose} role="presentation">
      <div className="tx-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Segment details">
        <div className="tx-sheet-handle" aria-hidden />
        <div className="tx-sheet-head">
          <h3>{panelProps.selectedUnassigned ? "Unassigned audio" : "Segment info"}</h3>
          <button type="button" className="tx-sheet-close" aria-label="Close" onClick={onClose}>
            <IconX size={18} />
          </button>
        </div>
        <div className="tx-sheet-body">
          <TranscriptInspector {...panelProps} />
        </div>
      </div>
    </div>
  );
}
