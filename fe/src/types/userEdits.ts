export type UserEditItem = {
  id: string;
  text: string;
  createdAt?: string;
};

export type UserProseNote = {
  note: string;
};

export type UserActionItemEdit = {
  id: string;
  task: string;
  owner?: string;
  deadline?: string | null;
  priority?: "low" | "medium" | "high";
  source: "user";
};

export type InsightsUserEdits = {
  keyInsights?: UserEditItem[];
  coachingOpportunities?: UserEditItem[];
  nextBestActions?: UserEditItem[];
  managerSummary?: UserProseNote;
};

export type MomUserEdits = {
  summary?: UserProseNote;
  key_discussion_points?: UserEditItem[];
  decisions?: UserEditItem[];
  risks_or_blockers?: UserEditItem[];
  action_items?: UserActionItemEdit[];
  whatsapp_summary?: UserProseNote;
  email_draft?: UserProseNote;
  press_note?: UserProseNote;
  insights?: InsightsUserEdits;
};
