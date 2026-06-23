import type { MomContent } from "../types";
import type { GeneratedActionItem, GeneratedMinutes } from "../types/minutes";
import type { GeneratedInsights } from "../types/insights";
import type {
  InsightsUserEdits,
  MomUserEdits,
  UserActionItemEdit,
  UserEditItem,
  UserProseNote,
} from "../types/userEdits";

export function emptyMomUserEdits(): MomUserEdits {
  return {
    key_discussion_points: [],
    decisions: [],
    risks_or_blockers: [],
    action_items: [],
  };
}

export function emptyInsightsUserEdits(): InsightsUserEdits {
  return {
    keyInsights: [],
    coachingOpportunities: [],
    nextBestActions: [],
  };
}

export function normalizeMomUserEdits(raw: unknown): MomUserEdits {
  if (!raw || typeof raw !== "object") return emptyMomUserEdits();
  const o = raw as Record<string, unknown>;
  return {
    summary: normalizeProse(o.summary),
    key_discussion_points: normalizeItems(o.key_discussion_points),
    decisions: normalizeItems(o.decisions),
    risks_or_blockers: normalizeItems(o.risks_or_blockers),
    action_items: normalizeActionItems(o.action_items),
    whatsapp_summary: normalizeProse(o.whatsapp_summary),
    email_draft: normalizeProse(o.email_draft),
    press_note: normalizeProse(o.press_note),
    insights: normalizeInsightsUserEdits(o.insights),
  };
}

export function normalizeInsightsUserEdits(raw: unknown): InsightsUserEdits {
  if (!raw || typeof raw !== "object") return emptyInsightsUserEdits();
  const o = raw as Record<string, unknown>;
  return {
    keyInsights: normalizeItems(o.keyInsights),
    coachingOpportunities: normalizeItems(o.coachingOpportunities),
    nextBestActions: normalizeItems(o.nextBestActions),
    managerSummary: normalizeProse(o.managerSummary),
  };
}

function normalizeProse(raw: unknown): UserProseNote | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const note = String((raw as UserProseNote).note ?? "").trim();
  return note ? { note } : undefined;
}

function normalizeItems(raw: unknown): UserEditItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is UserEditItem => Boolean(item && typeof item === "object" && item.id))
    .map((item) => ({
      id: String(item.id),
      text: String(item.text ?? ""),
      createdAt: item.createdAt,
    }));
}

function normalizeActionItems(raw: unknown): UserActionItemEdit[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is UserActionItemEdit => Boolean(item && typeof item === "object" && item.id))
    .map((item) => ({
      id: String(item.id),
      task: String(item.task ?? ""),
      owner: item.owner ? String(item.owner) : undefined,
      deadline: item.deadline ?? undefined,
      priority: item.priority,
      source: "user" as const,
    }));
}

export function newUserEditItem(text = ""): UserEditItem {
  return { id: crypto.randomUUID(), text, createdAt: new Date().toISOString() };
}

export function newUserActionItem(task = ""): UserActionItemEdit {
  return {
    id: crypto.randomUUID(),
    task,
    owner: "",
    deadline: null,
    priority: "medium",
    source: "user",
  };
}

export function userEditsFromMom(mom: MomContent | null | undefined): MomUserEdits {
  return normalizeMomUserEdits(mom?.user_edits);
}

export function mergeMinutesWithUserEdits(
  minutes: GeneratedMinutes,
  userEdits: MomUserEdits
): GeneratedMinutes {
  const userActions: GeneratedActionItem[] = (userEdits.action_items ?? []).map((a) => ({
    id: a.id,
    text: a.task,
    owner: a.owner || undefined,
    dueDate: a.deadline ?? undefined,
    status: "open" as const,
    priority: a.priority,
    isUserAdded: true,
  }));

  return {
    ...minutes,
    summary: appendProse(minutes.summary, userEdits.summary?.note) ?? "",
    keyDiscussionPoints: [
      ...minutes.keyDiscussionPoints,
      ...(userEdits.key_discussion_points ?? []).map((i) => i.text).filter(Boolean),
    ],
    decisions: [
      ...minutes.decisions,
      ...(userEdits.decisions ?? []).map((i) => i.text).filter(Boolean),
    ],
    risksAndFollowUps: [
      ...minutes.risksAndFollowUps,
      ...(userEdits.risks_or_blockers ?? []).map((i) => i.text).filter(Boolean),
    ],
    actionItems: [...minutes.actionItems, ...userActions],
    whatsappSummary: appendProse(minutes.whatsappSummary, userEdits.whatsapp_summary?.note),
    emailDraft: appendProse(minutes.emailDraft, userEdits.email_draft?.note),
    pressNote: appendProse(minutes.pressNote, userEdits.press_note?.note),
  };
}

export function mergeInsightsWithUserEdits(
  insights: GeneratedInsights,
  userEdits: InsightsUserEdits | undefined
): GeneratedInsights {
  if (!userEdits) return insights;
  return {
    ...insights,
    managerSummary: appendProse(insights.managerSummary, userEdits.managerSummary?.note) ?? "",
    keyInsights: [
      ...insights.keyInsights,
      ...(userEdits.keyInsights ?? []).map((i) => i.text).filter(Boolean),
    ],
    coachingOpportunities: [
      ...insights.coachingOpportunities,
      ...(userEdits.coachingOpportunities ?? []).map((i) => i.text).filter(Boolean),
    ],
    nextBestActions: [
      ...insights.nextBestActions,
      ...(userEdits.nextBestActions ?? []).map((i) => i.text).filter(Boolean),
    ],
  };
}

function appendProse(base: string | undefined, note: string | undefined): string | undefined {
  const a = base?.trim() ?? "";
  const b = note?.trim() ?? "";
  if (!a && !b) return undefined;
  if (!a) return b;
  if (!b) return a;
  return `${a}\n\n---\n\n**Your notes:**\n${b}`;
}

export function countMomUserEditChanges(a: MomUserEdits, b: MomUserEdits): number {
  return JSON.stringify(stripEmptyMomEdits(a)) === JSON.stringify(stripEmptyMomEdits(b)) ? 0 : 1;
}

export function countInsightsUserEditChanges(a: InsightsUserEdits, b: InsightsUserEdits): number {
  return JSON.stringify(stripEmptyInsightsEdits(a)) === JSON.stringify(stripEmptyInsightsEdits(b)) ? 0 : 1;
}

export function stripEmptyMomEdits(edits: MomUserEdits): MomUserEdits {
  const out: MomUserEdits = {};
  if (edits.summary?.note?.trim()) out.summary = { note: edits.summary.note.trim() };
  const lists: (keyof MomUserEdits)[] = [
    "key_discussion_points",
    "decisions",
    "risks_or_blockers",
  ];
  for (const key of lists) {
    const items = (edits[key] as UserEditItem[] | undefined)?.filter((i) => i.text.trim());
    if (items?.length) (out as Record<string, unknown>)[key] = items;
  }
  const actions = edits.action_items?.filter((a) => a.task.trim());
  if (actions?.length) out.action_items = actions;
  if (edits.whatsapp_summary?.note?.trim()) out.whatsapp_summary = { note: edits.whatsapp_summary.note.trim() };
  if (edits.email_draft?.note?.trim()) out.email_draft = { note: edits.email_draft.note.trim() };
  if (edits.press_note?.note?.trim()) out.press_note = { note: edits.press_note.note.trim() };
  if (edits.insights) {
    const ins = stripEmptyInsightsEdits(edits.insights);
    if (Object.keys(ins).length) out.insights = ins;
  }
  return out;
}

export function stripEmptyInsightsEdits(edits: InsightsUserEdits): InsightsUserEdits {
  const out: InsightsUserEdits = {};
  if (edits.managerSummary?.note?.trim()) out.managerSummary = { note: edits.managerSummary.note.trim() };
  const lists: (keyof InsightsUserEdits)[] = [
    "keyInsights",
    "coachingOpportunities",
    "nextBestActions",
  ];
  for (const key of lists) {
    const items = (edits[key] as UserEditItem[] | undefined)?.filter((i) => i.text.trim());
    if (items?.length) (out as Record<string, unknown>)[key] = items;
  }
  return out;
}

/** Split merged display lists back into AI-only counts for section rendering */
export function userItemCount(edits: MomUserEdits, section: keyof MomUserEdits): number {
  const val = edits[section];
  if (Array.isArray(val)) return val.length;
  return 0;
}
