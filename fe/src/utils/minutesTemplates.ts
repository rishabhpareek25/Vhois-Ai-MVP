import type { MinutesTemplateKey, OutputFormatKey } from "../types/minutes";

export type MinutesTemplateDef = {
  key: MinutesTemplateKey;
  label: string;
  icon: string;
  description: string;
  defaultPrompt: string;
};

export const MINUTES_TEMPLATES: MinutesTemplateDef[] = [
  {
    key: "formal_mom",
    label: "Formal MOM",
    icon: "📄",
    description: "Comprehensive minutes with agenda, discussion, decisions and action items.",
    defaultPrompt:
      "Generate formal meeting minutes with agenda, attendees, summary, key discussion points, decisions, action items with owners and deadlines, and follow-ups.",
  },
  {
    key: "executive_summary",
    label: "Executive Summary",
    icon: "✓",
    description: "Short leadership-ready summary with key outcomes.",
    defaultPrompt:
      "Generate an executive summary highlighting key outcomes, business impact, decisions, and next steps.",
  },
  {
    key: "action_items",
    label: "Action Items",
    icon: "☑",
    description: "Extract tasks, owners, deadlines and blockers.",
    defaultPrompt:
      "Extract all action items from this meeting with owners, deadlines, priority, and blockers.",
  },
  {
    key: "decision_log",
    label: "Decision Log",
    icon: "⚖",
    description: "List decisions, context, owners and consequences.",
    defaultPrompt:
      "Create a decision log with each decision, reason, owner, affected team, and follow-up requirement.",
  },
  {
    key: "press_note",
    label: "Press Note",
    icon: "📰",
    description: "Create a polished external-facing press note.",
    defaultPrompt: "Create a concise press-note style summary suitable for external communication.",
  },
  {
    key: "whatsapp_summary",
    label: "WhatsApp Summary",
    icon: "💬",
    description: "Create a short WhatsApp-ready update.",
    defaultPrompt:
      "Create a short WhatsApp-ready summary with key decisions and next steps in simple language.",
  },
  {
    key: "email_followup",
    label: "Email Follow-up",
    icon: "✉",
    description: "Create a follow-up email draft.",
    defaultPrompt:
      "Draft a professional follow-up email summarizing the meeting, decisions, action items, and next steps.",
  },
  {
    key: "client_update",
    label: "Client Update",
    icon: "👤",
    description: "Create a client-friendly update.",
    defaultPrompt:
      "Create a client-friendly update with progress, decisions, pending items, and next steps.",
  },
];

export const OUTPUT_FORMATS: { key: OutputFormatKey; label: string; subtitle: string }[] = [
  { key: "structured_minutes", label: "Minutes", subtitle: "Structured" },
  { key: "brief_summary", label: "Summary", subtitle: "Brief" },
  { key: "whatsapp_summary", label: "Chat Summary", subtitle: "WhatsApp" },
  { key: "email_draft", label: "Email Draft", subtitle: "Email" },
  { key: "press_note", label: "Press Note", subtitle: "External" },
];

export function getTemplate(key: MinutesTemplateKey): MinutesTemplateDef {
  return MINUTES_TEMPLATES.find((t) => t.key === key) ?? MINUTES_TEMPLATES[0];
}

/** Primary CTA label, e.g. "Generate Action Items" */
export function getGenerateButtonLabel(key: MinutesTemplateKey): string {
  return `Generate ${getTemplate(key).label}`;
}

export function getMomActionLabel(
  templateKey: MinutesTemplateKey,
  hasMinutes: boolean,
  customPromptEnabled: boolean
): string {
  if (customPromptEnabled) {
    return hasMinutes ? "Regenerate custom section" : "Generate custom section";
  }
  const label = getTemplate(templateKey).label;
  return hasMinutes ? `Regenerate ${label}` : `Generate ${label}`;
}

export function buildGenerationPrompt(
  templateKey: MinutesTemplateKey,
  options: {
    customPromptEnabled: boolean;
    prompt: string;
    tone: string;
    audience: string;
    length: string;
    promptFormat: string;
    includeNamedSpeakers: boolean;
    includeDecisions: boolean;
    includeActionItems: boolean;
  }
): string {
  const base = options.customPromptEnabled ? options.prompt : getTemplate(templateKey).defaultPrompt;
  const extras: string[] = [
    `Tone: ${options.tone}.`,
    `Audience: ${options.audience}.`,
    `Length: ${options.length}.`,
    `Format style: ${options.promptFormat.replace(/_/g, " ")}.`,
    getTemplateScopeInstruction(templateKey),
  ];

  if (templateKey === "formal_mom") {
    if (options.includeNamedSpeakers) extras.push("Use named speakers where available.");
    if (options.includeDecisions) extras.push("Include a clear decisions section.");
    if (options.includeActionItems) extras.push("Include action items with owners and deadlines.");
  }

  return `${base}\n\n${extras.join(" ")}`;
}

function getTemplateScopeInstruction(templateKey: MinutesTemplateKey): string {
  switch (templateKey) {
    case "formal_mom":
      return "Output comprehensive formal meeting minutes only (summary, discussion points, decisions, action items, risks). Do not include WhatsApp, email, or press formats.";
    case "action_items":
      return "Output ONLY action items with owners, deadlines, priority, and blockers. Do not include summary, decisions, or other sections.";
    case "executive_summary":
      return "Output ONLY a concise executive summary. Do not include action items table or alternate formats.";
    case "decision_log":
      return "Output ONLY a decision log. Do not include action items, summary, or alternate formats.";
    case "press_note":
      return "Output ONLY a press-note style summary. Do not include meeting minutes sections or other formats.";
    case "whatsapp_summary":
      return "Output ONLY a short WhatsApp-ready message. Do not include formal minutes or other formats.";
    case "email_followup":
      return "Output ONLY a follow-up email draft. Do not include formal minutes or other formats.";
    case "client_update":
      return "Output ONLY a client-friendly update with progress, decisions, and next steps.";
    default:
      return "";
  }
}
