import { API_BASE } from "../constants";
import { isCriticalWorkActive, waitForSessionExtend } from "../auth/sessionExtendBridge";
import type {
  JobListResponse,
  JobStatusResponse,
  MomResponse,
  RawJsonResponse,
  TranscriptResponse,
  UploadUrlResponse,
} from "../types";
import type { SpeakerMode } from "../constants";

// Injected by AuthProvider so the client can silently refresh tokens.
let tokenRefresher: (() => Promise<string>) | null = null;
export function setTokenRefresher(fn: () => Promise<string>) {
  tokenRefresher = fn;
}

function sanitizeApiError(msg: string): string {
  const low = msg.toLowerCase();
  if (low.includes("bedrock") || low.includes("mantle") || low.includes(".env") || low.includes("api_key") || low.includes("expired")) {
    return "AI is temporarily unavailable. Please try again shortly.";
  }
  if (low.includes("invalid json") || low.includes("empty response")) {
    return "AI could not build a response. Try a shorter prompt.";
  }
  return msg.length > 180 ? msg.slice(0, 177) + "..." : msg;
}

let accessTokenGetter: () => string | null = () => null;

export function setAccessTokenGetter(fn: () => string | null) {
  accessTokenGetter = fn;
}

export async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const makeHeaders = (token: string | null) => ({
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options?.headers,
  });

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: makeHeaders(accessTokenGetter()),
  });

  // On 401: attempt a silent token refresh once, then retry the request.
  // This keeps the user in flow when their access token expires mid-session
  // (Cognito default: 1 hour) while the refresh token is still valid (30 days).
  if (res.status === 401 && tokenRefresher) {
    try {
      const newToken = await tokenRefresher();
      const retried = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: makeHeaders(newToken),
      });
      if (retried.status === 401) {
        throw new Error("Session expired — please sign in again.");
      }
      if (!retried.ok) {
        let detail = retried.statusText;
        try {
          const body = await retried.json();
          detail = body.detail ?? body.message ?? JSON.stringify(body);
          if (Array.isArray(detail)) {
            detail = detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join("; ");
          }
        } catch { /* ignore */ }
        throw new Error(sanitizeApiError(String(detail)));
      }
      return retried.json() as Promise<T>;
    } catch (refreshErr) {
      if (isCriticalWorkActive()) {
        const extended = await waitForSessionExtend();
        if (extended) {
          const retried = await fetch(`${API_BASE}${path}`, {
            ...options,
            headers: makeHeaders(accessTokenGetter()),
          });
          if (retried.ok) return retried.json() as Promise<T>;
        }
      }
      throw new Error("Session expired — please sign in again.");
    }
  }

  if (res.status === 401) throw new Error("Session expired — please sign in again.");
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? body.message ?? JSON.stringify(body);
      if (Array.isArray(detail)) {
        detail = detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join("; ");
      }
    } catch {
      /* ignore */
    }
    throw new Error(sanitizeApiError(String(detail)));
  }
  return res.json() as Promise<T>;
}

export function importLiveTranscript(
  fileName: string,
  transcript: string,
  language: string,
  speakerMode: SpeakerMode,
  numSpeakers?: number,
  minSpeakers?: number,
  maxSpeakers?: number
): Promise<{ jobId: string; uploadUrl: string }> {
  return request("/jobs/import-live", {
    method: "POST",
    body: JSON.stringify({ fileName, transcript, language, speakerMode, numSpeakers, minSpeakers, maxSpeakers }),
  });
}

export interface BotJoinParams {
  meetUrl: string;
  language: string;
  speakerMode: SpeakerMode;
  numSpeakers?: number;
  minSpeakers?: number;
  maxSpeakers?: number;
}

export function joinMeetingBot(
  params: BotJoinParams
): Promise<{ jobId: string; botId: string; message: string }> {
  return request("/bot/join", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export interface UploadUrlParams {
  fileName: string;
  contentType: string;
  language: string;
  speakerMode: SpeakerMode;
  numSpeakers?: number;
  minSpeakers?: number;
  maxSpeakers?: number;
}

export async function createUploadUrl(
  params: UploadUrlParams
): Promise<UploadUrlResponse> {
  return request<UploadUrlResponse>("/jobs/upload-url", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export async function uploadFileToS3(
  uploadUrl: string,
  file: File,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
    signal,
  });
  if (!res.ok) {
    throw new Error(`S3 upload failed: ${res.status} ${res.statusText}`);
  }
}

export async function startJob(jobId: string): Promise<{
  jobId: string;
  status: string;
  transcriptionJobId: string;
  message: string;
}> {
  return request(`/jobs/${jobId}/start`, { method: "POST" });
}

export async function getJobStatus(jobId: string): Promise<JobStatusResponse> {
  return request<JobStatusResponse>(`/jobs/${jobId}/status`);
}

export async function getTranscript(jobId: string): Promise<TranscriptResponse> {
  return request<TranscriptResponse>(`/jobs/${jobId}/transcript`);
}

export async function updateSpeakers(
  jobId: string,
  speakerMap: Record<string, string>
): Promise<{ jobId: string; speakerMap: Record<string, string> }> {
  return request(`/jobs/${jobId}/speakers`, {
    method: "PATCH",
    body: JSON.stringify({ speakerMap }),
  });
}

export async function updateTranscript(
  jobId: string,
  payload: {
    speakerMap?: Record<string, string>;
    segments?: Array<{ start: number; end: number; speaker: string; text: string }>;
  }
): Promise<{ jobId: string; speakerMap: Record<string, string>; savedAt: string }> {
  return request(`/jobs/${jobId}/transcript`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function translateTranscript(jobId: string): Promise<TranscriptResponse> {
  return request<TranscriptResponse>(`/jobs/${jobId}/transcript/translate`, {
    method: "POST",
  });
}

export async function generateMom(
  jobId: string,
  options?: {
    templateKey?: string;
    tone?: string;
    audience?: string;
    length?: string;
    promptFormat?: string;
    customPrompt?: string | null;
    outputFormat?: string;
    includeSummary?: boolean;
    includeActionItems?: boolean;
    includeDecisions?: boolean;
    includeRisks?: boolean;
    includeSpeakerInsights?: boolean;
    includeMeetingInsights?: boolean;
    includeNamedSpeakers?: boolean;
  }
): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/mom/generate`, {
    method: "POST",
    body: JSON.stringify({
      templateKey: options?.templateKey ?? "formal_mom",
      tone: options?.tone ?? "professional",
      audience: options?.audience ?? "internal",
      length: options?.length ?? "standard",
      promptFormat: options?.promptFormat ?? "structured",
      customPrompt: options?.customPrompt ?? null,
      outputFormat: options?.outputFormat ?? "structured_minutes",
      includeSummary: options?.includeSummary ?? true,
      includeActionItems: options?.includeActionItems ?? true,
      includeDecisions: options?.includeDecisions ?? true,
      includeRisks: options?.includeRisks ?? true,
      includeSpeakerInsights: options?.includeSpeakerInsights ?? true,
      includeMeetingInsights: options?.includeMeetingInsights ?? true,
      includeNamedSpeakers: options?.includeNamedSpeakers ?? true,
    }),
  });
}

export async function generateMomFormat(
  jobId: string,
  formatType: import("../types").MomFormatType
): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/mom/format`, {
    method: "POST",
    body: JSON.stringify({ formatType }),
  });
}

export async function generateCustomContent(jobId: string, prompt: string): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/mom/custom`, {
    method: "POST",
    body: JSON.stringify({ prompt }),
  });
}

export async function generateCustomInsights(jobId: string, prompt: string): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/insights/custom`, {
    method: "POST",
    body: JSON.stringify({ prompt }),
  });
}

export async function generateCallInsights(
  jobId: string,
  options: {
    insightPackKey: string;
    prompt?: string;
    analysisDepth?: string;
    includeEvidenceSnippets?: boolean;
    includeCoachingActions?: boolean;
    includeRiskEvents?: boolean;
  }
): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/insights/generate`, {
    method: "POST",
    body: JSON.stringify({
      insightPackKey: options.insightPackKey,
      prompt: options.prompt ?? "",
      analysisDepth: options.analysisDepth ?? "standard",
      includeEvidenceSnippets: options.includeEvidenceSnippets ?? true,
      includeCoachingActions: options.includeCoachingActions ?? true,
      includeRiskEvents: options.includeRiskEvents ?? true,
    }),
  });
}

export async function getMom(jobId: string): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/mom`);
}

export async function getMomVersions(jobId: string): Promise<{ jobId: string; versions: any[] }> {
  return request<{ jobId: string; versions: any[] }>(`/jobs/${jobId}/mom/versions`);
}

export async function getMomVersion(jobId: string, versionId: string): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/mom/versions/${versionId}`);
}

export async function updateMomUserEdits(
  jobId: string,
  userEdits: import("../types/userEdits").MomUserEdits,
  versionId?: string
): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/mom`, {
    method: "PATCH",
    body: JSON.stringify({ versionId: versionId ?? null, userEdits }),
  });
}

export async function listJobs(): Promise<JobListResponse> {
  return request<JobListResponse>("/jobs");
}

export async function renameJob(jobId: string, fileName: string): Promise<{ jobId: string; fileName: string }> {
  return request(`/jobs/${jobId}`, { method: "PATCH", body: JSON.stringify({ fileName }) });
}

export async function deleteJob(jobId: string): Promise<{ jobId: string; deleted: boolean; message: string }> {
  return request(`/jobs/${jobId}`, { method: "DELETE" });
}

export async function getAudioUrl(jobId: string): Promise<{ jobId: string; url: string; expiresIn: number }> {
  return request(`/jobs/${jobId}/audio-url`);
}

/** Same-origin authenticated audio bytes — reliable for WaveSurfer + HTML audio. */
export async function fetchAudioBlob(jobId: string): Promise<Blob> {
  const token = accessTokenGetter();
  const res = await fetch(`${API_BASE}/jobs/${jobId}/audio`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const err = await res.text().catch(() => res.statusText);
    throw new Error(err || "Failed to load audio");
  }
  return res.blob();
}

export async function getRawJson(jobId: string): Promise<RawJsonResponse> {
  return request<RawJsonResponse>(`/jobs/${jobId}/raw`);
}

export type FeatureGateResponse = {
  locked: boolean;
  unlocked: boolean;
  enabled: boolean;
};

export type FeatureAccessResponse = {
  unlockVersion: number;
  liveStream: FeatureGateResponse;
  googleMeet: FeatureGateResponse;
};

export async function getFeatureAccess(): Promise<FeatureAccessResponse> {
  return request<FeatureAccessResponse>("/me/features");
}

export async function unlockFeature(
  feature: "live_stream" | "google_meet",
  code: string
): Promise<FeatureAccessResponse> {
  return request<FeatureAccessResponse>("/me/features/unlock", {
    method: "POST",
    body: JSON.stringify({ feature, code }),
  });
}

export async function updateFeatureEnabled(
  feature: "live_stream" | "google_meet",
  enabled: boolean
): Promise<FeatureAccessResponse> {
  return request<FeatureAccessResponse>("/me/features", {
    method: "PATCH",
    body: JSON.stringify({ feature, enabled }),
  });
}
