import { useEffect, useRef } from "react";
import { IconX } from "../icons/Icons";
import { useBreakpoint } from "../../hooks/useMediaQuery";
import type { TranscriptSegment } from "../../types/recording";
import { TranscriptSegmentRow } from "./TranscriptSegmentRow";
import { TranscriptSegmentCard } from "./TranscriptSegmentCard";
import { Loader } from "../Loader";

type Props = {
  segments: TranscriptSegment[];
  selectedSegmentId: string | null;
  activeSegmentId: string | null;
  playingSegmentId: string | null;
  searchQuery: string;
  loading?: boolean;
  emptyMessage?: string;
  onSelect: (id: string) => void;
  onPlay: (id: string) => void;
  onOpenDetails: (id: string) => void;
};

export function TranscriptTimeline({
  segments,
  selectedSegmentId,
  activeSegmentId,
  playingSegmentId,
  searchQuery,
  loading,
  emptyMessage,
  onSelect,
  onPlay,
  onOpenDetails,
}: Props) {
  const { isMobile } = useBreakpoint();
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (!selectedSegmentId) return;
    const el = rowRefs.current.get(selectedSegmentId);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedSegmentId]);

  if (loading) {
    return <Loader label="Loading transcript…" />;
  }

  if (!segments.length) {
    return <p className="tx-empty">{emptyMessage ?? "No transcript segments."}</p>;
  }

  const setRef = (id: string) => (el: HTMLElement | null) => {
    if (el) rowRefs.current.set(id, el);
    else rowRefs.current.delete(id);
  };

  return (
    <div className="tx-timeline">
      {isMobile
        ? segments.map((seg) => (
            <div key={seg.id} ref={setRef(seg.id)}>
              <TranscriptSegmentCard
                segment={seg}
                selected={selectedSegmentId === seg.id}
                active={activeSegmentId === seg.id}
                playing={playingSegmentId === seg.id}
                searchQuery={searchQuery}
                onSelect={() => onSelect(seg.id)}
                onPlay={() => onPlay(seg.id)}
                onDetails={() => onOpenDetails(seg.id)}
              />
            </div>
          ))
        : segments.map((seg) => (
            <div key={seg.id} ref={setRef(seg.id)}>
              <TranscriptSegmentRow
                segment={seg}
                selected={selectedSegmentId === seg.id}
                active={activeSegmentId === seg.id}
                playing={playingSegmentId === seg.id}
                searchQuery={searchQuery}
                onSelect={() => onSelect(seg.id)}
                onPlay={() => onPlay(seg.id)}
              />
            </div>
          ))}
    </div>
  );
}

export function TranscriptSearchBar({
  value,
  onChange,
  resultCount,
  hasQuery,
}: {
  value: string;
  onChange: (v: string) => void;
  resultCount?: number;
  hasQuery?: boolean;
}) {
  return (
    <div className="tx-search-wrap">
      <input
        type="search"
        className="tx-search"
        placeholder="Search transcript, speaker, keyword…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Search transcript"
      />
      {value && (
        <button type="button" className="tx-search-clear" aria-label="Clear search" onClick={() => onChange("")}>
          <IconX size={14} />
        </button>
      )}
      {hasQuery && resultCount != null && (
        <span className="tx-search-count">{resultCount} result{resultCount === 1 ? "" : "s"}</span>
      )}
    </div>
  );
}
