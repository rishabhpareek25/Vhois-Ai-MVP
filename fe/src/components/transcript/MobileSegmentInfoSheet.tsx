import { IconX } from "../icons/Icons";
import { SegmentInfoPanel } from "./SegmentInfoPanel";
import type { Speaker, TranscriptSegment } from "../../types/recording";

type Props = {
  open: boolean;
  onClose: () => void;
  selectedSegment: TranscriptSegment | null;
  speakers: Speaker[];
  onAssignSpeaker: (segmentId: string, speakerId: string) => void;
  onPlaySegment: (segmentId: string) => void;
  onUpdateText: (segmentId: string, text: string) => void;
};

export function MobileSegmentInfoSheet({
  open,
  onClose,
  selectedSegment,
  speakers,
  onAssignSpeaker,
  onPlaySegment,
  onUpdateText,
}: Props) {
  if (!open) return null;

  return (
    <div className="tx-sheet-backdrop" onClick={onClose} role="presentation">
      <div className="tx-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Segment details">
        <div className="tx-sheet-handle" aria-hidden />
        <div className="tx-sheet-head">
          <h3>Segment info</h3>
          <button type="button" className="tx-sheet-close" aria-label="Close" onClick={onClose}>
            <IconX size={18} />
          </button>
        </div>
        <div className="tx-sheet-body">
          <SegmentInfoPanel
            selectedSegment={selectedSegment}
            speakers={speakers}
            onAssignSpeaker={onAssignSpeaker}
            onPlaySegment={onPlaySegment}
            onUpdateText={onUpdateText}
          />
        </div>
      </div>
    </div>
  );
}
