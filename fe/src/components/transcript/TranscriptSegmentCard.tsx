import { memo } from "react";
import { IconPlay, IconPause } from "../icons/Icons";
import { getSpeakerColor } from "../../utils/speakerColors";
import { formatTime } from "../../utils/time";
import type { TranscriptSegment } from "../../types/recording";

type Props = {
  segment: TranscriptSegment;
  selected: boolean;
  active: boolean;
  playing: boolean;
  searchQuery?: string;
  onSelect: () => void;
  onPlay: () => void;
  onDetails: () => void;
};

export const TranscriptSegmentCard = memo(function TranscriptSegmentCard({
  segment,
  selected,
  active,
  playing,
  onSelect,
  onPlay,
  onDetails,
}: Props) {
  const color = getSpeakerColor(segment.speakerId);

  return (
    <article
      className={`tx-card ${selected ? "selected" : ""} ${active ? "active" : ""}`}
      onClick={onSelect}
    >
      <div className="tx-card-head">
        <span className="tx-card-dot" style={{ backgroundColor: color }} aria-hidden />
        <span className="tx-card-speaker" style={{ color }}>
          {segment.speakerLabel}
        </span>
        <time className="tx-card-time">{segment.startLabel || formatTime(segment.start)}</time>
        <button
          type="button"
          className="tx-card-play"
          aria-label={playing ? "Pause" : "Play segment"}
          onClick={(e) => {
            e.stopPropagation();
            onPlay();
          }}
        >
          {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
        </button>
      </div>
      <p className="tx-card-text">{segment.text}</p>
      <div className="tx-card-foot">
        <button
          type="button"
          className="tx-card-action"
          onClick={(e) => {
            e.stopPropagation();
            onDetails();
          }}
        >
          Details
        </button>
      </div>
    </article>
  );
});
