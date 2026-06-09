import { useMemo, useState } from "react";
import { FormattedText } from "../FormattedText";
import { IconCheck } from "../icons/Icons";
import type { GeneratedMinutes } from "../../types/minutes";
import { formatRelativeTime } from "../../utils/minutesExport";
import { ActionItemsTable } from "./ActionItemsTable";
import { GeneratedMinutesSectionCard } from "./GeneratedMinutesSectionCard";

type FormatKey = "whatsapp" | "email" | "press";

type Props = {
  minutes: GeneratedMinutes | null;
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

  const handleCopy = () => {
    onCopy();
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
    hasText(minutes.pressNote)
  );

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
            <button type="button" className="mom-output-act mom-output-act-primary" onClick={onRegenerate}>
              Regenerate
            </button>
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
          {!hasCoreContent && (
            <div className="mom-empty-card compact">
              <p>No structured sections returned. Try regenerating with a different template or custom prompt.</p>
              <button type="button" className="mom-hero-generate-btn" onClick={onRegenerate}>Regenerate</button>
            </div>
          )}

          <div className={`mom-output-stack ${mobile ? "mobile" : ""}`}>
            {hasText(minutes.summary) && (
              <GeneratedMinutesSectionCard title="Summary" number={1}>
                <FormattedText text={minutes.summary} />
              </GeneratedMinutesSectionCard>
            )}

            {minutes.keyDiscussionPoints.length > 0 && (
              <GeneratedMinutesSectionCard title="Key Discussion Points" number={2}>
                <ul className="mom-bullet-list">
                  {minutes.keyDiscussionPoints.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </GeneratedMinutesSectionCard>
            )}

            {minutes.decisions.length > 0 && (
              <GeneratedMinutesSectionCard title="Decisions Made" number={3}>
                <ul className="mom-bullet-list">
                  {minutes.decisions.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </GeneratedMinutesSectionCard>
            )}

            {minutes.actionItems.length > 0 && (
              <GeneratedMinutesSectionCard title="Action Items" number={4}>
                <ActionItemsTable items={minutes.actionItems} mobile={mobile} />
              </GeneratedMinutesSectionCard>
            )}

            {minutes.risksAndFollowUps.length > 0 && (
              <GeneratedMinutesSectionCard title="Risks / Follow-ups" number={5}>
                <ul className="mom-bullet-list">
                  {minutes.risksAndFollowUps.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </GeneratedMinutesSectionCard>
            )}

            {hasText(minutes.whatsappSummary) && (
              <GeneratedMinutesSectionCard title="WhatsApp Summary" number={6}>
                <FormattedText text={minutes.whatsappSummary!} />
              </GeneratedMinutesSectionCard>
            )}

            {hasText(minutes.emailDraft) && (
              <GeneratedMinutesSectionCard title="Email Draft" number={7}>
                <FormattedText text={minutes.emailDraft!} />
              </GeneratedMinutesSectionCard>
            )}

            {hasText(minutes.pressNote) && (
              <GeneratedMinutesSectionCard title="Press Note" number={8}>
                <FormattedText text={minutes.pressNote!} />
              </GeneratedMinutesSectionCard>
            )}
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
