import type { Speaker } from "../../types/recording";
import { getSpeakerName } from "../../utils/recordingAdapters";
import { speakerChipStyle } from "../../utils/speakerColors";

type Props = {
  speakers: Speaker[];
  activeSpeakerId: string | null;
  onFilter: (speakerId: string | null) => void;
};

export function SpeakerChips({ speakers, activeSpeakerId, onFilter }: Props) {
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
        return (
          <button
            key={sp.id}
            type="button"
            className={`tx-chip ${activeSpeakerId === sp.id ? "active" : ""}`}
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
