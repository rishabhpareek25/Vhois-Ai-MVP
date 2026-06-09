import { memo } from "react";
import { IconPlay, IconPause } from "../icons/Icons";
import { getSpeakerColor } from "../../utils/speakerColors";
import { formatTime, formatDuration } from "../../utils/time";
import type { TranscriptSegment } from "../../types/recording";

type Props = {
  segment: TranscriptSegment;
  selected: boolean;
  active: boolean;
  playing: boolean;
  searchQuery?: string;
  onSelect: () => void;
  onPlay: () => void;
  onDetails?: () => void;
};

function highlightText(text: string, query: string) {
  if (!query.trim()) return text;
  const q = query.trim();
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="tx-search-hit">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export const TranscriptSegmentRow = memo(function TranscriptSegmentRow({
  segment,
  selected,
  active,
  playing,
  searchQuery = "",
  onSelect,
  onPlay,
}: Props) {
  const color = getSpeakerColor(segment.speakerId);
  const dur = segment.end - segment.start;

  return (
    <article
      className={`tx-row ${selected ? "selected" : ""} ${active ? "active" : ""}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="tx-row-marker" style={{ backgroundColor: color }} aria-hidden />
      <div className="tx-row-body">
        <div className="tx-row-head">
          <time className="tx-row-time">{segment.startLabel || formatTime(segment.start)}</time>
          <span className="tx-row-speaker" style={{ color }}>
            {segment.speakerLabel}
          </span>
          {dur > 0 && <span className="tx-row-dur">{formatDuration(dur)}</span>}
          <button
            type="button"
            className="tx-row-play"
            aria-label={playing ? "Pause segment" : "Play segment"}
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
          >
            {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
          </button>
        </div>
        <p className="tx-row-text">{highlightText(segment.text, searchQuery)}</p>
      </div>
    </article>
  );
});
