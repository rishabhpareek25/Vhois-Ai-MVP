export type MinutesTemplateKey =
  | "formal_mom"
  | "executive_summary"
  | "action_items"
  | "decision_log"
  | "press_note"
  | "whatsapp_summary"
  | "email_followup"
  | "client_update";

export type OutputFormatKey =
  | "structured_minutes"
  | "brief_summary"
  | "whatsapp_summary"
  | "email_draft"
  | "press_note";

export type MinutesTone = "professional" | "concise" | "formal" | "friendly" | "executive";
export type MinutesAudience = "internal" | "client" | "leadership" | "technical" | "public";
export type MinutesLength = "brief" | "standard" | "detailed";
export type PromptFormat = "structured" | "bullet_points" | "narrative" | "table_based";

export type GeneratedActionItem = {
  id: string;
  text: string;
  owner?: string;
  dueDate?: string;
  status?: "open" | "done" | "blocked";
  priority?: "low" | "medium" | "high";
  isUserAdded?: boolean;
};

export type GeneratedMinutes = {
  id: string;
  version: string;
  createdAt: string;
  templateKey: MinutesTemplateKey;
  outputFormat: OutputFormatKey;
  title?: string;
  summary: string;
  keyDiscussionPoints: string[];
  decisions: string[];
  actionItems: GeneratedActionItem[];
  risksAndFollowUps: string[];
  whatsappSummary?: string;
  emailDraft?: string;
  pressNote?: string;
  customSections: MomCustomSection[];
};

export type MomCustomSection = {
  id: string;
  title: string;
  content: string;
  prompt: string;
};

export type MinutesVersionEntry = {
  id: string;
  version: string;
  createdAt: string;
  minutes: GeneratedMinutes;
};

export type MinutesGenerateOptions = {
  templateKey: MinutesTemplateKey;
  outputFormat: OutputFormatKey;
  customPromptEnabled: boolean;
  prompt: string;
  tone: MinutesTone;
  audience: MinutesAudience;
  length: MinutesLength;
  promptFormat: PromptFormat;
  includeNamedSpeakers: boolean;
  includeDecisions: boolean;
  includeActionItems: boolean;
};
