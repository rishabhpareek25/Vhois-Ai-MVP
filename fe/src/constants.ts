export const API_BASE = "/api";

export const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "bn", label: "Bengali" },
  { code: "mr", label: "Marathi" },
  { code: "gu", label: "Gujarati" },
  { code: "kn", label: "Kannada" },
  { code: "ml", label: "Malayalam" },
  { code: "pa", label: "Punjabi" },
  { code: "ur", label: "Urdu" },
  { code: "as", label: "Assamese" },
  { code: "brx", label: "Bodo" },
  { code: "doi", label: "Dogri" },
  { code: "kok", label: "Konkani" },
  { code: "ks", label: "Kashmiri" },
  { code: "mai", label: "Maithili" },
  { code: "mni", label: "Manipuri" },
  { code: "ne", label: "Nepali" },
  { code: "or", label: "Odia" },
  { code: "sa", label: "Sanskrit" },
  { code: "sat", label: "Santali" },
  { code: "sd", label: "Sindhi" },
];

export type SpeakerMode = "auto" | "exact" | "range";

export type AppView = "library" | "new-audio" | "detail" | "live-stream" | "profile";

export type DetailTab = "transcript" | "mom" | "speakers" | "insights" | "raw";

export const DETAIL_TABS: [DetailTab, string, string][] = [
  ["transcript", "⌘", "Transcript"],
  ["mom", "◈", "Minutes"],
  ["speakers", "◉", "Speakers"],
  ["insights", "◎", "Insights"],
  ["raw", "⊞", "Export"],
];

export const MOM_FORMAT_OPTIONS: { id: import("./types").MomFormatType; label: string }[] = [
  { id: "newspaper", label: "Newspaper article" },
  { id: "executive_brief", label: "Executive brief" },
  { id: "email_recap", label: "Email recap" },
  { id: "bullet_brief", label: "Bullet brief" },
  { id: "social_post", label: "LinkedIn post" },
];
