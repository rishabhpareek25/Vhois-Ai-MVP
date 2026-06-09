import { API_BASE } from "../constants";
import type {
  JobListResponse,
  JobStatusResponse,
  MomResponse,
  RawJsonResponse,
  TranscriptResponse,
  UploadUrlResponse,
} from "../types";
import type { SpeakerMode } from "../constants";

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

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const token = accessTokenGetter();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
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
  file: File
): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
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

export async function generateMom(
  jobId: string,
  options?: {
    includeSummary?: boolean;
    includeActionItems?: boolean;
    includeDecisions?: boolean;
    includeRisks?: boolean;
    includeSpeakerInsights?: boolean;
    includeMeetingInsights?: boolean;
  }
): Promise<MomResponse> {
  return request<MomResponse>(`/jobs/${jobId}/mom/generate`, {
    method: "POST",
    body: JSON.stringify({
      includeSummary: options?.includeSummary ?? true,
      includeActionItems: options?.includeActionItems ?? true,
      includeDecisions: options?.includeDecisions ?? true,
      includeRisks: options?.includeRisks ?? true,
      includeSpeakerInsights: options?.includeSpeakerInsights ?? true,
      includeMeetingInsights: options?.includeMeetingInsights ?? true,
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

export async function getRawJson(jobId: string): Promise<RawJsonResponse> {
  return request<RawJsonResponse>(`/jobs/${jobId}/raw`);
}
