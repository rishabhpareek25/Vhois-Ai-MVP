import type { CSSProperties } from "react";

export const SPEAKER_COLORS = [
  "#FF6B6B",
  "#4ECDC4",
  "#45B7D1",
  "#96CEB4",
  "#FFEAA7",
  "#DDA0DD",
  "#98FB98",
  "#FFB347",
  "#B39DDB",
  "#80CBC4",
];

const colorCache = new Map<string, string>();

function speakerIndex(speakerId: string): number {
  const n = parseInt(speakerId.replace(/\D/g, ""), 10);
  if (Number.isFinite(n)) return n;
  let hash = 0;
  for (let i = 0; i < speakerId.length; i++) {
    hash = (hash + speakerId.charCodeAt(i) * (i + 1)) % SPEAKER_COLORS.length;
  }
  return hash;
}

export function getSpeakerColor(speakerId: string): string {
  if (!speakerId) return SPEAKER_COLORS[0];
  const cached = colorCache.get(speakerId);
  if (cached) return cached;
  const color = SPEAKER_COLORS[speakerIndex(speakerId) % SPEAKER_COLORS.length];
  colorCache.set(speakerId, color);
  return color;
}

export function speakerChipStyle(color: string): CSSProperties {
  return {
    backgroundColor: `${color}30`,
    borderColor: `${color}99`,
    color,
    fontWeight: 600,
  };
}

export function speakerRegionStyle(color: string, active = false): CSSProperties {
  return {
    backgroundColor: active ? `${color}44` : `${color}28`,
    borderColor: active ? color : `${color}66`,
    boxShadow: active ? `0 0 0 1px ${color}88, 0 0 12px ${color}33` : undefined,
  };
}
