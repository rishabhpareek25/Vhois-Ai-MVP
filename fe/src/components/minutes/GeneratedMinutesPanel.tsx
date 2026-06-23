import { useMemo, useState } from "react";
import { FormattedText } from "../FormattedText";
import { IconCheck } from "../icons/Icons";
import { EditableBulletList } from "../shared/EditableBulletList";
import { EditableProseNote } from "../shared/EditableProseNote";
import { EditableUserActionItems } from "../shared/EditableUserActionItems";
import type { GeneratedMinutes } from "../../types/minutes";
import type { MomUserEdits } from "../../types/userEdits";
import { mergeMinutesWithUserEdits } from "../../utils/userEditsUtils";
import { formatRelativeTime, buildMinutesMarkdown } from "../../utils/minutesExport";
import { ActionItemsTable } from "./ActionItemsTable";
import { GeneratedMinutesSectionCard } from "./GeneratedMinutesSectionCard";

type FormatKey = "whatsapp" | "email" | "press";

type Props = {
  minutes: GeneratedMinutes | null;
  userEdits: MomUserEdits;
  onUserEditsChange: (patch: Partial<MomUserEdits>) => void;
  editsDisabled?: boolean;
  generating: boolean;
  formatGenerating: FormatKey | null;
  error: string | null;
  hasTranscript: boolean;
  mobile?: boolean;
  onRegenerate: () => void;
  onCopy: () => void;
  onDownload: (format: "txt" | "md") => void;
  onRetry: () => void;
  onTryTemplate: (template: "formal_mom" | "whatsapp_summary") => void;
  onGenerateFormat: (format: FormatKey) => void;
  generateLabel: string;
};

function SkeletonCard({ tall }: { tall?: boolean }) {
  return (
    <div className={`mom-skeleton-card ${tall ? "tall" : ""}`}>
      <div className="mom-skeleton-line w40" />
      <div className="mom-skeleton-line w80" />
      <div className="mom-skeleton-line w60" />
    </div>
  );
}

function hasText(v?: string | null): boolean {
  return Boolean(v?.trim());
}

export function GeneratedMinutesPanel({
  minutes,
  userEdits,
  onUserEditsChange,
  editsDisabled,
  generating,
  formatGenerating,
  error,
  hasTranscript,
  mobile,
  onRegenerate,
  onCopy,
  onDownload,
  onRetry,
  onTryTemplate,
  onGenerateFormat,
  generateLabel,
}: Props) {
  const [dlOpen, setDlOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const timeLabel = useMemo(
    () => (minutes ? formatRelativeTime(minutes.createdAt) : ""),
    [minutes]
  );

  const exportMinutes = useMemo(
    () => (minutes ? mergeMinutesWithUserEdits(minutes, userEdits) : null),
    [minutes, userEdits]
  );

  const handleCopy = () => {
    if (exportMinutes) {
      void navigator.clipboard.writeText(buildMinutesMarkdown(exportMinutes));
    } else {
      onCopy();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const missingFormats = useMemo(() => {
    if (!minutes || minutes.templateKey !== "formal_mom") return [] as FormatKey[];
    const out: FormatKey[] = [];
    if (!hasText(minutes.whatsappSummary)) out.push("whatsapp");
    if (!hasText(minutes.emailDraft)) out.push("email");
    if (!hasText(minutes.pressNote)) out.push("press");
    return out;
  }, [minutes]);

  const hasCoreContent = minutes && (
    hasText(minutes.summary) ||
    minutes.keyDiscussionPoints.length > 0 ||
    minutes.decisions.length > 0 ||
    minutes.actionItems.length > 0 ||
    minutes.risksAndFollowUps.length > 0 ||
    hasText(minutes.whatsappSummary) ||
    hasText(minutes.emailDraft) ||
    hasText(minutes.pressNote) ||
    minutes.customSections.length > 0
  );

  const hasUserContent = Boolean(
    userEdits.summary?.note?.trim() ||
    userEdits.key_discussion_points?.length ||
    userEdits.decisions?.length ||
    userEdits.risks_or_blockers?.length ||
    userEdits.action_items?.length ||
    userEdits.whatsapp_summary?.note?.trim() ||
    userEdits.email_draft?.note?.trim() ||
    userEdits.press_note?.note?.trim()
  );

  const sectionCount = useMemo(() => {
    if (!minutes) return 0;
    let n = 0;
    if (hasText(minutes.summary)) n++;
    if (minutes.keyDiscussionPoints.length > 0) n++;
    if (minutes.decisions.length > 0) n++;
    if (minutes.actionItems.length > 0) n++;
    if (minutes.risksAndFollowUps.length > 0) n++;
    if (hasText(minutes.whatsappSummary)) n++;
    if (hasText(minutes.emailDraft)) n++;
    if (hasText(minutes.pressNote)) n++;
    return n;
  }, [minutes]);

  const showSummarySection = hasText(minutes?.summary) || userEdits.summary?.note !== undefined || !hasCoreContent;
  const showKeyPoints = (minutes?.keyDiscussionPoints.length ?? 0) > 0 || true;
  const showDecisions = (minutes?.decisions.length ?? 0) > 0 || true;
  const showActions = (minutes?.actionItems.length ?? 0) > 0 || true;
  const showRisks = (minutes?.risksAndFollowUps.length ?? 0) > 0 || true;

  return (
    <section className="mom-output-panel">
      <div className="mom-output-panel-head">
        <div className="mom-output-panel-head-left">
          <span className="mom-section-label">Generated Minutes</span>
          {minutes && (
            <div className="mom-output-meta">
              <span className="mom-version-badge">{minutes.version}</span>
              <span className="mom-time-badge">{timeLabel}</span>
            </div>
          )}
        </div>
        {minutes && !generating && (
          <div className="mom-output-actions">
            <button type="button" className="mom-output-act" onClick={handleCopy}>
              {copied ? <><IconCheck size={12} /> Copied</> : "Copy"}
            </button>
            <div className="mom-dl-wrap">
              <button type="button" className="mom-output-act" onClick={() => setDlOpen((v) => !v)}>
                Download ▾
              </button>
              {dlOpen && (
                <div className="mom-dl-menu">
                  <button type="button" onClick={() => { onDownload("md"); setDlOpen(false); }}>Markdown (.md)</button>
                  <button type="button" onClick={() => { onDownload("txt"); setDlOpen(false); }}>Plain text (.txt)</button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mom-error-card">
          <h4>Minutes generation failed</h4>
          <p>We could not generate minutes from this transcript. Please retry or adjust your prompt.</p>
          <div className="mom-error-actions">
            <button type="button" className="btn btn-sm mom-hero-generate-btn-inline" onClick={onRetry}>Retry</button>
          </div>
        </div>
      )}

      {generating && (
        <div className="mom-output-stack">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard tall />
        </div>
      )}

      {!generating && !minutes && !error && (
        <div className="mom-empty-card">
          {!hasTranscript ? (
            <>
              <h4>Transcript not ready</h4>
              <p>Minutes will be available once transcription completes.</p>
            </>
          ) : (
            <>
              <h4>No minutes generated yet</h4>
              <p>Choose a template, adjust the prompt above, then click <strong>{generateLabel}</strong> in the prompt editor.</p>
              <div className="mom-empty-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onTryTemplate("formal_mom")}>Try Formal MOM</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onTryTemplate("whatsapp_summary")}>Try WhatsApp Summary</button>
              </div>
            </>
          )}
        </div>
      )}

      {!generating && minutes && (
        <>
          {!hasCoreContent && !hasUserContent && (
            <div className="mom-empty-card compact">
              <p>No structured sections returned. Try regenerating with a different template or custom prompt.</p>
              <button type="button" className="mom-hero-generate-btn" onClick={onRegenerate}>{generateLabel}</button>
            </div>
          )}

          <div className={`mom-output-stack ${mobile ? "mobile" : ""}`}>
            {showSummarySection && (
              <GeneratedMinutesSectionCard title="Summary" number={1}>
                {hasText(minutes.summary) && <FormattedText text={minutes.summary} />}
                <EditableProseNote
                  note={userEdits.summary}
                  disabled={editsDisabled}
                  onChange={(summary) => onUserEditsChange({ summary })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {showKeyPoints && (
              <GeneratedMinutesSectionCard title="Key Discussion Points" number={2}>
                {minutes.keyDiscussionPoints.length > 0 && (
                  <ul className="mom-bullet-list">
                    {minutes.keyDiscussionPoints.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                )}
                <EditableBulletList
                  items={userEdits.key_discussion_points ?? []}
                  disabled={editsDisabled}
                  onChange={(key_discussion_points) => onUserEditsChange({ key_discussion_points })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {showDecisions && (
              <GeneratedMinutesSectionCard title="Decisions Made" number={3}>
                {minutes.decisions.length > 0 && (
                  <ul className="mom-bullet-list">
                    {minutes.decisions.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                )}
                <EditableBulletList
                  items={userEdits.decisions ?? []}
                  disabled={editsDisabled}
                  onChange={(decisions) => onUserEditsChange({ decisions })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {showActions && (
              <GeneratedMinutesSectionCard title="Action Items" number={4}>
                {minutes.actionItems.filter((a) => !a.isUserAdded).length > 0 && (
                  <ActionItemsTable items={minutes.actionItems.filter((a) => !a.isUserAdded)} mobile={mobile} />
                )}
                <EditableUserActionItems
                  items={userEdits.action_items ?? []}
                  disabled={editsDisabled}
                  onChange={(action_items) => onUserEditsChange({ action_items })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {showRisks && (
              <GeneratedMinutesSectionCard title="Risks / Follow-ups" number={5}>
                {minutes.risksAndFollowUps.length > 0 && (
                  <ul className="mom-bullet-list">
                    {minutes.risksAndFollowUps.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                )}
                <EditableBulletList
                  items={userEdits.risks_or_blockers ?? []}
                  disabled={editsDisabled}
                  placeholder="Add a risk or follow-up…"
                  onChange={(risks_or_blockers) => onUserEditsChange({ risks_or_blockers })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {(hasText(minutes.whatsappSummary) || userEdits.whatsapp_summary?.note) && (
              <GeneratedMinutesSectionCard title="WhatsApp Summary" number={6}>
                {hasText(minutes.whatsappSummary) && <FormattedText text={minutes.whatsappSummary!} />}
                <EditableProseNote
                  note={userEdits.whatsapp_summary}
                  disabled={editsDisabled}
                  onChange={(whatsapp_summary) => onUserEditsChange({ whatsapp_summary })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {(hasText(minutes.emailDraft) || userEdits.email_draft?.note) && (
              <GeneratedMinutesSectionCard title="Email Draft" number={7}>
                {hasText(minutes.emailDraft) && <FormattedText text={minutes.emailDraft!} />}
                <EditableProseNote
                  note={userEdits.email_draft}
                  disabled={editsDisabled}
                  onChange={(email_draft) => onUserEditsChange({ email_draft })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {(hasText(minutes.pressNote) || userEdits.press_note?.note) && (
              <GeneratedMinutesSectionCard title="Press Note" number={8}>
                {hasText(minutes.pressNote) && <FormattedText text={minutes.pressNote!} />}
                <EditableProseNote
                  note={userEdits.press_note}
                  disabled={editsDisabled}
                  onChange={(press_note) => onUserEditsChange({ press_note })}
                />
              </GeneratedMinutesSectionCard>
            )}

            {minutes.customSections.map((section, idx) => (
              <GeneratedMinutesSectionCard
                key={section.id}
                title={section.title}
                number={sectionCount + idx + 1}
                className="mom-custom-section-card"
              >
                {section.prompt && (
                  <p className="mom-custom-prompt-label">
                    <span className="mom-custom-prompt-tag">Custom prompt</span>
                    {section.prompt}
                  </p>
                )}
                <FormattedText text={section.content} />
              </GeneratedMinutesSectionCard>
            ))}
          </div>

          {missingFormats.length > 0 && (
            <div className="mom-format-actions">
              <span className="mom-format-actions-label">Generate additional formats</span>
              <div className="mom-format-actions-btns">
                {missingFormats.includes("whatsapp") && (
                  <button
                    type="button"
                    className="mom-format-action-btn"
                    disabled={formatGenerating !== null}
                    onClick={() => onGenerateFormat("whatsapp")}
                  >
                    {formatGenerating === "whatsapp" ? "Generating…" : "WhatsApp Summary"}
                  </button>
                )}
                {missingFormats.includes("email") && (
                  <button
                    type="button"
                    className="mom-format-action-btn"
                    disabled={formatGenerating !== null}
                    onClick={() => onGenerateFormat("email")}
                  >
                    {formatGenerating === "email" ? "Generating…" : "Email Draft"}
                  </button>
                )}
                {missingFormats.includes("press") && (
                  <button
                    type="button"
                    className="mom-format-action-btn"
                    disabled={formatGenerating !== null}
                    onClick={() => onGenerateFormat("press")}
                  >
                    {formatGenerating === "press" ? "Generating…" : "Press Note"}
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
