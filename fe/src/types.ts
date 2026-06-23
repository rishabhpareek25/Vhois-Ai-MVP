export interface UploadUrlResponse {
  jobId: string;
  uploadUrl: string;
  s3Key: string;
  expiresIn: number;
}

export interface JobStatusResponse {
  jobId: string;
  status: string;
  progressMessage?: string;
  errorMessage?: string;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  startLabel: string;
  endLabel: string;
  speaker: string;
  displaySpeaker: string;
  text: string;
}

export interface TranscriptResponse {
  jobId: string;
  status: string;
  speakerMap: Record<string, string>;
  transcript: TranscriptSegment[];
}

export interface ActionItem {
  task: string;
  owner: string;
  deadline: string | null;
  priority: "low" | "medium" | "high";
}

export interface SpeakerInsight {
  speaker: string;
  main_points: string[];
  sentiment: "neutral" | "positive" | "concerned" | "negative";
}

export interface TalkBalance {
  speaker: string;
  share_pct: number;
}

export interface ResponseAnalysis {
  positive_pct: number;
  negative_pct: number;
  neutral_pct: number;
  summary: string;
}

export interface MeetingInsights {
  overall_sentiment: "positive" | "neutral" | "negative" | "mixed";
  engagement_score: number;
  decision_count: number;
  action_count: number;
  risk_level: "low" | "medium" | "high";
  behavioral_insights: string[];
  response_analysis: ResponseAnalysis;
  key_themes: string[];
  talk_balance: TalkBalance[];
}

export interface MomFormat {
  type: string;
  title: string;
  content: string;
}

export interface MomContent {
  title: string;
  summary: string;
  attendees_detected: string[];
  key_discussion_points: string[];
  decisions: string[];
  action_items: ActionItem[];
  risks_or_blockers: string[];
  follow_up_questions: string[];
  speaker_insights: SpeakerInsight[];
  meeting_insights?: MeetingInsights | null;
  formats?: MomFormat[];
  custom_content?: CustomContentItem[];
  custom_insights?: CustomInsightItem[];
  call_insights?: import("./types/insights").GeneratedInsights;
  user_edits?: import("./types/userEdits").MomUserEdits;
}

export interface CustomContentItem {
  id: string;
  prompt: string;
  title: string;
  content: string;
}

export interface Visualization {
  type: "bar" | "pie" | "line" | "kpi" | "donut";
  title: string;
  labels: string[];
  values: number[];
  unit: string;
}

export interface CustomInsightItem {
  id: string;
  prompt: string;
  title: string;
  summary: string;
  visualizations: Visualization[];
  highlights: string[];
}

export interface MomResponse {
  jobId: string;
  status: string;
  mom: MomContent;
  versionMeta?: {
    id: string;
    version: string;
    createdAt: string;
    templateKey: string;
    outputFormat: string;
  };
}

export interface JobListItem {
  jobId: string;
  fileName: string;
  language: string;
  status: string;
  createdAt: string;
}

export interface JobListResponse {
  jobs: JobListItem[];
}

export interface RawJsonResponse {
  jobId: string;
  data: unknown;
}

export type MomFormatType =
  | "newspaper"
  | "executive_brief"
  | "email_recap"
  | "bullet_brief"
  | "social_post";
