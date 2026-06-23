import type { EvidenceSnippet } from "../../types/insights";

import type { UserEditItem } from "../../types/userEdits";
import { EditableBulletList } from "../shared/EditableBulletList";
import { EditableProseNote } from "../shared/EditableProseNote";
import type { UserProseNote } from "../../types/userEdits";

export function KeyInsightsCard({
  items,
  loading,
  userItems,
  onUserItemsChange,
  editsDisabled,
}: {
  items: string[];
  loading?: boolean;
  userItems?: UserEditItem[];
  onUserItemsChange?: (items: UserEditItem[]) => void;
  editsDisabled?: boolean;
}) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">E.</span> Key Insights</h3>
      {loading ? (
        <div className="ins-skel-block" />
      ) : (
        <>
          {items.length > 0 && (
            <ol className="ins-ranked-list">
              {items.map((t, i) => (
                <li key={i}><span className="ins-rank-icon" aria-hidden>◆</span>{t}</li>
              ))}
            </ol>
          )}
          {onUserItemsChange && (
            <EditableBulletList
              items={userItems ?? []}
              disabled={editsDisabled}
              placeholder="Add your insight…"
              onChange={onUserItemsChange}
            />
          )}
        </>
      )}
    </article>
  );
}

export function CoachingOpportunitiesCard({
  items,
  loading,
  userItems,
  onUserItemsChange,
  editsDisabled,
}: {
  items: string[];
  loading?: boolean;
  userItems?: UserEditItem[];
  onUserItemsChange?: (items: UserEditItem[]) => void;
  editsDisabled?: boolean;
}) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">F.</span> Coaching Opportunities</h3>
      {loading ? (
        <div className="ins-skel-block" />
      ) : (
        <>
          {items.length > 0 && (
            <ul className="ins-coaching-list">
              {items.map((t, i) => (
                <li key={i}><span aria-hidden>◎</span>{t}</li>
              ))}
            </ul>
          )}
          {onUserItemsChange && (
            <EditableBulletList
              items={userItems ?? []}
              disabled={editsDisabled}
              placeholder="Add coaching note…"
              onChange={onUserItemsChange}
            />
          )}
        </>
      )}
    </article>
  );
}

export function ManagerSummaryCard({
  text,
  loading,
  userNote,
  onUserNoteChange,
  editsDisabled,
}: {
  text: string;
  loading?: boolean;
  userNote?: UserProseNote;
  onUserNoteChange?: (note: UserProseNote | undefined) => void;
  editsDisabled?: boolean;
}) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">I.</span> Manager Summary</h3>
      {loading ? (
        <div className="ins-skel-block tall" />
      ) : (
        <>
          {text && <p className="ins-prose">{text}</p>}
          {onUserNoteChange && (
            <EditableProseNote
              note={userNote}
              disabled={editsDisabled}
              onChange={onUserNoteChange}
            />
          )}
        </>
      )}
    </article>
  );
}

export function NextBestActionsCard({
  items,
  loading,
  userItems,
  onUserItemsChange,
  editsDisabled,
}: {
  items: string[];
  loading?: boolean;
  userItems?: UserEditItem[];
  onUserItemsChange?: (items: UserEditItem[]) => void;
  editsDisabled?: boolean;
}) {
  return (
    <article className="ins-panel-card ins-panel-fill">
      <h3 className="ins-panel-title"><span className="ins-panel-num">J.</span> Next Best Actions</h3>
      {loading ? (
        <div className="ins-skel-block" />
      ) : (
        <>
          {items.length > 0 && (
            <ul className="ins-action-list">
              {items.map((t, i) => (
                <li key={i}><span className="ins-check" aria-hidden>□</span>{t}</li>
              ))}
            </ul>
          )}
          {onUserItemsChange && (
            <EditableBulletList
              items={userItems ?? []}
              disabled={editsDisabled}
              placeholder="Add your action…"
              onChange={onUserItemsChange}
            />
          )}
        </>
      )}
    </article>
  );
}

export function EvidenceSnippetsCard({
  items,
  loading,
  onSeek,
  mobile,
}: {
  items: EvidenceSnippet[];
  loading?: boolean;
  onSeek?: (seconds: number) => void;
  mobile?: boolean;
}) {
  if (loading) {
    return (
      <article className="ins-panel-card ins-panel-fill">
        <h3 className="ins-panel-title"><span className="ins-panel-num">K.</span> Evidence Snippets</h3>
        <div className="ins-skel-block tall" />
      </article>
    );
  }
  return (
    <article className="ins-panel-card ins-panel-fill">
      <h3 className="ins-panel-title"><span className="ins-panel-num">K.</span> Evidence Snippets</h3>
      <div className={`ins-evidence-list ${mobile ? "mobile" : ""}`}>
        {items.map((e) => (
          <button
            key={e.id}
            type="button"
            className={`ins-evidence-item sent-${e.sentiment ?? "neutral"}`}
            onClick={() => e.timeSeconds != null && onSeek?.(e.timeSeconds)}
          >
            <blockquote>&ldquo;{e.quote}&rdquo;</blockquote>
            <span className="ins-evidence-meta">{e.time} · {e.speaker}</span>
          </button>
        ))}
      </div>
    </article>
  );
}
