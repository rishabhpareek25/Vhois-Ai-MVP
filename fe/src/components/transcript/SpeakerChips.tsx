import type { Speaker } from "../../types/recording";
import { getSpeakerName } from "../../utils/recordingAdapters";
import { speakerChipStyle } from "../../utils/speakerColors";

type Props = {
  speakers: Speaker[];
  activeSpeakerId: string | null;
  assignDropSpeakerId?: string | null;
  onFilter: (speakerId: string | null) => void;
};

export function SpeakerChips({
  speakers,
  activeSpeakerId,
  assignDropSpeakerId,
  onFilter,
}: Props) {
  return (
    <div className="tx-speaker-chips" role="toolbar" aria-label="Speaker filter">
      <button
        type="button"
        className={`tx-chip ${activeSpeakerId === null ? "active" : ""}`}
        onClick={() => onFilter(null)}
      >
        All speakers
      </button>
      {speakers.map((sp) => {
        const name = getSpeakerName(sp);
        const isDropTarget = assignDropSpeakerId === sp.id;
        return (
          <button
            key={sp.id}
            type="button"
            data-speaker-drop-id={sp.id}
            className={`tx-chip ${activeSpeakerId === sp.id ? "active" : ""} ${isDropTarget ? "drop-target" : ""}`}
            style={speakerChipStyle(sp.color)}
            onClick={() => onFilter(activeSpeakerId === sp.id ? null : sp.id)}
          >
            <span className="tx-chip-dot" style={{ backgroundColor: sp.color }} aria-hidden />
            {name} · {sp.segmentCount}
          </button>
        );
      })}
    </div>
  );
}
