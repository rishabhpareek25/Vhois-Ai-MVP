export type Speaker = {
  id: string;
  label: string;
  displayName?: string;
  color: string;
  segmentCount: number;
};

export type TranscriptSegment = {
  id: string;
  speakerId: string;
  speakerLabel: string;
  start: number;
  end: number;
  startLabel: string;
  endLabel: string;
  text: string;
  confidence?: number;
};

export type Recording = {
  id: string;
  name: string;
  language?: string;
  status: string;
  duration: number;
  audioUrl?: string;
  createdAt?: string;
};

export type SegmentOverride = {
  speakerId?: string;
  text?: string;
};

/** Time range with audio but no speaker segment assigned yet. */
export type UnassignedRange = {
  id: string;
  start: number;
  end: number;
};

export type DetailTabKey = "transcript" | "mom" | "speakers" | "insights" | "raw";
