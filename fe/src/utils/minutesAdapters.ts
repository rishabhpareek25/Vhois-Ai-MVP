import type { MomContent } from "../types";
import type {
  GeneratedActionItem,
  GeneratedMinutes,
  MinutesTemplateKey,
  OutputFormatKey,
} from "../types/minutes";

const FORMAT_TYPE_MAP: Record<string, keyof Pick<GeneratedMinutes, "pressNote" | "emailDraft" | "whatsappSummary">> = {
  newspaper: "pressNote",
  executive_brief: "whatsappSummary",
  email_recap: "emailDraft",
  bullet_brief: "whatsappSummary",
  social_post: "pressNote",
};

function mapActionItems(items: MomContent["action_items"]): GeneratedActionItem[] {
  return (items ?? []).map((a, i) => ({
    id: `action-${i}`,
    text: a.task,
    owner: a.owner || undefined,
    dueDate: a.deadline ?? undefined,
    status: "open" as const,
    priority: a.priority,
  }));
}

function extractFormatContent(mom: MomContent, type: string): string | undefined {
  return mom.formats?.find((f) => f.type === type)?.content?.trim() || undefined;
}

function latestCustom(mom: MomContent): { title: string; content: string; prompt: string } | undefined {
  const item = mom.custom_content?.[0];
  if (!item?.content?.trim()) return undefined;
  return item;
}

function linesFromText(text: string): string[] {
  return text
    .split(/\n+/)
    .map((l) => l.replace(/^[-*•\d.]+\s*/, "").trim())
    .filter(Boolean);
}

function parseActionItemsFromText(text: string): GeneratedActionItem[] {
  return linesFromText(text).map((line, i) => ({
    id: `custom-action-${i}`,
    text: line.replace(/^\*\*[^*]+\*\*:?\s*/, ""),
    status: "open" as const,
  }));
}

function extractFormats(mom: MomContent) {
  let pressNote = extractFormatContent(mom, "newspaper");
  let emailDraft = extractFormatContent(mom, "email_recap");
  let whatsappSummary = extractFormatContent(mom, "bullet_brief") ?? extractFormatContent(mom, "executive_brief");

  for (const fmt of mom.formats ?? []) {
    const field = FORMAT_TYPE_MAP[fmt.type];
    if (field === "pressNote" && !pressNote) pressNote = fmt.content?.trim();
    if (field === "emailDraft" && !emailDraft) emailDraft = fmt.content?.trim();
    if (field === "whatsappSummary" && !whatsappSummary) whatsappSummary = fmt.content?.trim();
  }

  return { pressNote, emailDraft, whatsappSummary };
}

function emptyGenerated(meta: {
  id: string;
  version: string;
  createdAt: string;
  templateKey: MinutesTemplateKey;
  outputFormat: OutputFormatKey;
  title?: string;
}): GeneratedMinutes {
  return {
    ...meta,
    title: meta.title,
    summary: "",
    keyDiscussionPoints: [],
    decisions: [],
    actionItems: [],
    risksAndFollowUps: [],
    whatsappSummary: undefined,
    emailDraft: undefined,
    pressNote: undefined,
  };
}

/** Map backend MomContent to UI model, scoped to the template that was requested. */
export function normalizeMomToGenerated(
  mom: MomContent,
  meta: {
    id: string;
    version: string;
    createdAt: string;
    templateKey: MinutesTemplateKey;
    outputFormat: OutputFormatKey;
  }
): GeneratedMinutes {
  const custom = latestCustom(mom);
  const customText = custom?.content ?? "";
  const formats = extractFormats(mom);
  const base = emptyGenerated({ ...meta, title: mom.title });

  switch (meta.templateKey) {
    case "formal_mom":
      return {
        ...base,
        summary: mom.summary?.trim() ?? "",
        keyDiscussionPoints: mom.key_discussion_points ?? [],
        decisions: mom.decisions ?? [],
        actionItems: mapActionItems(mom.action_items),
        risksAndFollowUps: [...(mom.risks_or_blockers ?? []), ...(mom.follow_up_questions ?? [])],
        // Optional formats only when explicitly generated via format API
        whatsappSummary: formats.whatsappSummary,
        emailDraft: formats.emailDraft,
        pressNote: formats.pressNote,
      };

    case "action_items": {
      const items = mapActionItems(mom.action_items);
      return {
        ...base,
        actionItems: items.length ? items : parseActionItemsFromText(customText),
      };
    }

    case "executive_summary":
      return {
        ...base,
        summary: customText || mom.summary?.trim() || "",
      };

    case "decision_log":
      return {
        ...base,
        decisions: mom.decisions?.length ? mom.decisions : linesFromText(customText),
      };

    case "press_note":
      return {
        ...base,
        pressNote: customText || formats.pressNote,
      };

    case "whatsapp_summary":
      return {
        ...base,
        whatsappSummary: customText || formats.whatsappSummary,
      };

    case "email_followup":
      return {
        ...base,
        emailDraft: customText || formats.emailDraft,
      };

    case "client_update":
      return {
        ...base,
        summary: customText || mom.summary?.trim() || "",
        actionItems: mapActionItems(mom.action_items),
        decisions: mom.decisions ?? [],
      };

    default:
      return base;
  }
}

export function createVersionLabel(index: number): string {
  if (index === 0) return "v1";
  return `v0.${index}`;
}
