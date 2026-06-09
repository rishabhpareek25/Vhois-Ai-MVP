import { useMemo } from "react";
import type { TranscriptSegment } from "../types/recording";

export function useTranscriptSearch(segments: TranscriptSegment[], query: string) {
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { filtered: segments, matchCount: segments.length, hasQuery: false };
    const filtered = segments.filter(
      (s) =>
        s.text.toLowerCase().includes(q) ||
        s.speakerLabel.toLowerCase().includes(q) ||
        s.speakerId.toLowerCase().includes(q)
    );
    return { filtered, matchCount: filtered.length, hasQuery: true };
  }, [segments, query]);
}
