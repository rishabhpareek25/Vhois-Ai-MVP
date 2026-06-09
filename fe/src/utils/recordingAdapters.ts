import type { JobListItem, TranscriptResponse } from "../types";
import type { Recording, Speaker, TranscriptSegment, SegmentOverride } from "../types/recording";
import { getSpeakerColor } from "./speakerColors";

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

export function normalizeSegments(raw: TranscriptResponse | null): TranscriptSegment[] {
  if (!raw?.transcript?.length) return [];
  return raw.transcript.map((seg, i) => ({
    id: `${seg.start}-${seg.end}-${seg.speaker}-${i}`,
    speakerId: seg.speaker,
    speakerLabel: seg.displaySpeaker || seg.speaker,
    start: seg.start,
    end: seg.end,
    startLabel: seg.startLabel,
    endLabel: seg.endLabel,
    text: seg.text,
  }));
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
    const defaultLabel = speakerId.replace(/^SPEAKER_/i, "Speaker ").replace(/_/g, " ");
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
  speakerMap: Record<string, string> = {}
): Speaker[] {
  const counts: Record<string, number> = {};
  for (const seg of segments) {
    counts[seg.speakerId] = (counts[seg.speakerId] ?? 0) + 1;
  }
  return Object.keys(counts)
    .sort((a, b) => {
      const na = parseInt(a.replace(/\D/g, ""), 10) || 0;
      const nb = parseInt(b.replace(/\D/g, ""), 10) || 0;
      return na - nb;
    })
    .map((id) => {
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
  return speakerId.replace(/^SPEAKER_/i, "Speaker ").replace(/_/g, " ");
}
