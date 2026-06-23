import type { JobListItem, TranscriptResponse } from "../types";
import type { Recording, Speaker, TranscriptSegment, SegmentOverride, UnassignedRange } from "../types/recording";
import { getSpeakerColor } from "./speakerColors";
import { formatTime } from "./time";

const MIN_SPLIT_GAP = 0.25;
export const UNASSIGNED_MIN_GAP = 0.25;
export const UNASSIGNED_ID_PREFIX = "gap:";
export const DRAFT_UNASSIGNED_PREFIX = "draft:";

export function roundSegmentTime(t: number): number {
  return Math.round(t * 1000) / 1000;
}

export function findSegmentAtTime(segments: TranscriptSegment[], time: number): TranscriptSegment | null {
  return segments.find((s) => time >= s.start && time < s.end) ?? null;
}

export function normalizeRecording(job: JobListItem, audioUrl?: string, duration = 0): Recording {
  return {
    id: job.jobId,
    name: job.fileName || "Untitled capture",
    language: job.language,
    status: job.status,
    duration,
    audioUrl,
    createdAt: job.createdAt,
  };
}

export function segmentStableId(seg: { start: number; end: number }, index: number): string {
  return `t${Math.round(seg.start * 1000)}-${Math.round(seg.end * 1000)}-${index}`;
}

export function normalizeSegments(raw: TranscriptResponse | null): TranscriptSegment[] {
  if (!raw?.transcript?.length) return [];
  return raw.transcript.map((seg, i) => ({
    id: segmentStableId(seg, i),
    speakerId: seg.speaker,
    speakerLabel: seg.displaySpeaker || seg.speaker,
    start: seg.start,
    end: seg.end,
    startLabel: seg.startLabel,
    endLabel: seg.endLabel,
    text: seg.text,
  }));
}

/** All speaker IDs that should stay in the roster (even with 0 segments). */
export function collectSpeakerRoster(
  segments: TranscriptSegment[],
  speakerMap: Record<string, string>,
  extraIds: string[] = []
): string[] {
  const ids = new Set<string>();
  for (const seg of segments) ids.add(seg.speakerId);
  for (const key of Object.keys(speakerMap)) ids.add(key);
  for (const id of extraIds) ids.add(id);
  return [...ids].sort((a, b) => {
    const na = parseInt(a.replace(/\D/g, ""), 10) || 0;
    const nb = parseInt(b.replace(/\D/g, ""), 10) || 0;
    return na - nb;
  });
}

export function nextSpeakerId(roster: string[]): string {
  let max = -1;
  for (const id of roster) {
    const n = parseInt(id.replace(/\D/g, ""), 10);
    if (!Number.isNaN(n)) max = Math.max(max, n);
  }
  const next = max + 1;
  return `SPEAKER_${String(next).padStart(2, "0")}`;
}

export function applySegmentOverrides(
  segments: TranscriptSegment[],
  overrides: Record<string, SegmentOverride>,
  speakerMap: Record<string, string>
): TranscriptSegment[] {
  return segments.map((seg) => {
    const o = overrides[seg.id];
    const speakerId = o?.speakerId ?? seg.speakerId;
    const name = speakerMap[speakerId]?.trim();
    const defaultLabel = defaultSpeakerLabel(speakerId);
    return {
      ...seg,
      speakerId,
      speakerLabel: name || defaultLabel,
      text: o?.text ?? seg.text,
    };
  });
}

export function normalizeSpeakers(
  segments: TranscriptSegment[],
  speakerMap: Record<string, string> = {},
  rosterIds?: string[]
): Speaker[] {
  const counts: Record<string, number> = {};
  for (const seg of segments) {
    counts[seg.speakerId] = (counts[seg.speakerId] ?? 0) + 1;
  }
  const ids = rosterIds?.length ? rosterIds : Object.keys(counts);
  return ids.map((id) => {
    const displayName = speakerMap[id]?.trim();
    return {
      id,
      label: id,
      displayName: displayName || undefined,
      color: getSpeakerColor(id),
      segmentCount: counts[id] ?? 0,
    };
  });
}

export function getSpeakerName(speaker: Speaker): string {
  return speaker.displayName || speaker.label.replace(/SPEAKER_/i, "Speaker ").replace(/_/g, " ");
}

export function computeDurationFromSegments(segments: TranscriptSegment[]): number {
  if (!segments.length) return 0;
  return Math.max(...segments.map((s) => s.end));
}

export function computeSpeakerTalkTimes(segments: TranscriptSegment[]): Record<string, number> {
  const times: Record<string, number> = {};
  for (const seg of segments) {
    times[seg.speakerId] = (times[seg.speakerId] ?? 0) + Math.max(0, seg.end - seg.start);
  }
  return times;
}

export function defaultSpeakerLabel(speakerId: string): string {
  const m = speakerId.match(/SPEAKER_(\d+)/i);
  if (m) return `Speaker ${parseInt(m[1], 10) + 1}`;
  return speakerId.replace(/_/g, " ");
}

export function segmentsToApi(segments: TranscriptSegment[]): Array<{ start: number; end: number; speaker: string; text: string }> {
  return segments.map((s) => ({
    start: roundSegmentTime(s.start),
    end: roundSegmentTime(s.end),
    speaker: s.speakerId,
    text: s.text,
  }));
}

export function canSplitSegmentAt(seg: TranscriptSegment, time: number): boolean {
  return time > seg.start + MIN_SPLIT_GAP && time < seg.end - MIN_SPLIT_GAP;
}

function splitTextAtRatio(text: string, ratio: number): [string, string] {
  const t = text.trim();
  if (!t) return ["", ""];
  const target = Math.max(1, Math.min(t.length - 1, Math.round(t.length * ratio)));
  for (let d = 0; d <= 40; d++) {
    for (const pos of [target + d, target - d]) {
      if (pos <= 0 || pos >= t.length || !/\s/u.test(t[pos])) continue;
      const a = t.slice(0, pos).trim();
      const b = t.slice(pos).trim();
      if (a && b) return [a, b];
    }
  }
  const half = Math.floor(t.length / 2);
  return [t.slice(0, half).trim(), t.slice(half).trim()];
}

export function reindexSegmentIds(segments: TranscriptSegment[]): TranscriptSegment[] {
  return segments.map((seg, i) => ({
    ...seg,
    id: segmentStableId(seg, i),
  }));
}

export function splitSegmentAt(
  segments: TranscriptSegment[],
  segmentId: string,
  splitTime: number,
  speakerMap: Record<string, string> = {}
): { segments: TranscriptSegment[]; newSegmentId: string } | null {
  const idx = segments.findIndex((s) => s.id === segmentId);
  if (idx < 0) return null;
  const seg = segments[idx];
  if (!canSplitSegmentAt(seg, splitTime)) return null;

  const t = roundSegmentTime(splitTime);
  const ratio = (t - seg.start) / (seg.end - seg.start);
  const [textA, textB] = splitTextAtRatio(seg.text, ratio);
  const label = speakerMap[seg.speakerId]?.trim() || defaultSpeakerLabel(seg.speakerId);

  const partA: TranscriptSegment = {
    ...seg,
    end: t,
    endLabel: formatTime(t),
    text: textA || seg.text,
    speakerLabel: label,
  };
  const partB: TranscriptSegment = {
    ...seg,
    start: t,
    startLabel: formatTime(t),
    text: textB || "",
    speakerLabel: label,
  };

  const merged = [...segments.slice(0, idx), partA, partB, ...segments.slice(idx + 1)];
  const reindexed = reindexSegmentIds(merged);
  return { segments: reindexed, newSegmentId: reindexed[idx + 1]?.id ?? reindexed[idx].id };
}

export function countSegmentDiffs(a: TranscriptSegment[], b: TranscriptSegment[]): number {
  if (segmentsContentEqual(a, b)) return 0;
  let n = Math.abs(a.length - b.length);
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const s = a[i];
    const t = b[i];
    if (
      s.speakerId !== t.speakerId ||
      s.text !== t.text ||
      Math.abs(s.start - t.start) > 0.001 ||
      Math.abs(s.end - t.end) > 0.001
    ) {
      n++;
    }
  }
  return n;
}

export function segmentsContentEqual(a: TranscriptSegment[], b: TranscriptSegment[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((s, i) => {
    const t = b[i];
    return (
      roundSegmentTime(s.start) === roundSegmentTime(t.start) &&
      roundSegmentTime(s.end) === roundSegmentTime(t.end) &&
      s.speakerId === t.speakerId &&
      s.text.trim() === t.text.trim()
    );
  });
}

export function withSpeakerLabels(
  segments: TranscriptSegment[],
  speakerMap: Record<string, string>
): TranscriptSegment[] {
  return segments.map((seg) => ({
    ...seg,
    speakerLabel: speakerMap[seg.speakerId]?.trim() || defaultSpeakerLabel(seg.speakerId),
  }));
}

export function unassignedRangeId(start: number, end: number): string {
  return `${UNASSIGNED_ID_PREFIX}${Math.round(start * 1000)}-${Math.round(end * 1000)}`;
}

export function isUnassignedRangeId(id: string): boolean {
  return id.startsWith(UNASSIGNED_ID_PREFIX) || id.startsWith(DRAFT_UNASSIGNED_PREFIX);
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/** Gaps between assigned segments (and before/after audio) with no speaker coverage. */
export function computeUnassignedRanges(
  segments: TranscriptSegment[],
  duration: number,
  minGap = UNASSIGNED_MIN_GAP
): UnassignedRange[] {
  const total = duration > 0 ? duration : computeDurationFromSegments(segments);
  if (total <= 0) return [];

  const sorted = [...segments].sort((a, b) => a.start - b.start);
  const gaps: UnassignedRange[] = [];
  let cursor = 0;

  for (const seg of sorted) {
    if (seg.start - cursor >= minGap) {
      const start = roundSegmentTime(cursor);
      const end = roundSegmentTime(seg.start);
      gaps.push({ id: unassignedRangeId(start, end), start, end });
    }
    cursor = Math.max(cursor, seg.end);
  }

  if (total - cursor >= minGap) {
    const start = roundSegmentTime(cursor);
    const end = roundSegmentTime(total);
    gaps.push({ id: unassignedRangeId(start, end), start, end });
  }

  return gaps;
}

/** Keep only the portions of a range that do not overlap assigned segments. */
export function clipRangeToUnassignedSpace(
  start: number,
  end: number,
  segments: TranscriptSegment[],
  duration: number,
  minGap = UNASSIGNED_MIN_GAP
): UnassignedRange[] {
  const total = duration > 0 ? duration : computeDurationFromSegments(segments);
  const clampedStart = roundSegmentTime(Math.max(0, start));
  const clampedEnd = roundSegmentTime(Math.min(total, end));
  if (clampedEnd - clampedStart < minGap) return [];

  const sorted = [...segments].sort((a, b) => a.start - b.start);
  const parts: UnassignedRange[] = [];
  let cursor = clampedStart;

  for (const seg of sorted) {
    if (seg.end <= cursor || seg.start >= clampedEnd) continue;
    if (seg.start > cursor && seg.start - cursor >= minGap) {
      const s = roundSegmentTime(cursor);
      const e = roundSegmentTime(seg.start);
      parts.push({ id: unassignedRangeId(s, e), start: s, end: e });
    }
    cursor = Math.max(cursor, seg.end);
  }

  if (clampedEnd - cursor >= minGap) {
    const s = roundSegmentTime(cursor);
    const e = roundSegmentTime(clampedEnd);
    parts.push({ id: unassignedRangeId(s, e), start: s, end: e });
  }

  return parts;
}

export function mergeUnassignedRanges(
  computed: UnassignedRange[],
  overrides: Record<string, Pick<UnassignedRange, "start" | "end">>,
  manual: UnassignedRange[],
  segments: TranscriptSegment[],
  duration: number
): UnassignedRange[] {
  const fromComputed = computed.map((gap) => {
    const o = overrides[gap.id];
    if (!o) return gap;
    const clipped = clipRangeToUnassignedSpace(o.start, o.end, segments, duration);
    const match = clipped.find((c) => rangesOverlap(c.start, c.end, gap.start, gap.end));
    return match ?? gap;
  });

  const manualValid = manual.flatMap((r) =>
    clipRangeToUnassignedSpace(r.start, r.end, segments, duration).map((part) => ({
      ...part,
      id: r.id.startsWith(DRAFT_UNASSIGNED_PREFIX) ? r.id : part.id,
    }))
  );

  const merged = [...fromComputed];
  for (const draft of manualValid) {
    const duplicate = merged.some((g) => rangesOverlap(g.start, g.end, draft.start, draft.end));
    if (!duplicate) merged.push(draft);
  }

  return merged.sort((a, b) => a.start - b.start);
}

export function createSegmentFromUnassignedRange(
  segments: TranscriptSegment[],
  range: UnassignedRange,
  speakerId: string,
  speakerMap: Record<string, string> = {}
): TranscriptSegment[] {
  const label = speakerMap[speakerId]?.trim() || defaultSpeakerLabel(speakerId);
  const newSeg: TranscriptSegment = {
    id: segmentStableId({ start: range.start, end: range.end }, segments.length),
    speakerId,
    speakerLabel: label,
    start: range.start,
    end: range.end,
    startLabel: formatTime(range.start),
    endLabel: formatTime(range.end),
    text: "",
  };
  const merged = [...segments, newSeg].sort((a, b) => a.start - b.start);
  return reindexSegmentIds(merged);
}
