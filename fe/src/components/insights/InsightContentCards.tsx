import type { EvidenceSnippet } from "../../types/insights";

export function KeyInsightsCard({ items, loading }: { items: string[]; loading?: boolean }) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">E.</span> Key Insights</h3>
      {loading ? (
        <div className="ins-skel-block" />
      ) : (
        <ol className="ins-ranked-list">
          {items.map((t, i) => (
            <li key={i}><span className="ins-rank-icon" aria-hidden>◆</span>{t}</li>
          ))}
        </ol>
      )}
    </article>
  );
}

export function CoachingOpportunitiesCard({ items, loading }: { items: string[]; loading?: boolean }) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">F.</span> Coaching Opportunities</h3>
      {loading ? (
        <div className="ins-skel-block" />
      ) : (
        <ul className="ins-coaching-list">
          {items.map((t, i) => (
            <li key={i}><span aria-hidden>◎</span>{t}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function ManagerSummaryCard({ text, loading }: { text: string; loading?: boolean }) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">I.</span> Manager Summary</h3>
      {loading ? <div className="ins-skel-block tall" /> : <p className="ins-prose">{text}</p>}
    </article>
  );
}

export function NextBestActionsCard({ items, loading }: { items: string[]; loading?: boolean }) {
  return (
    <article className="ins-panel-card ins-panel-fill">
      <h3 className="ins-panel-title"><span className="ins-panel-num">J.</span> Next Best Actions</h3>
      {loading ? (
        <div className="ins-skel-block" />
      ) : (
        <ul className="ins-action-list">
          {items.map((t, i) => (
            <li key={i}><span className="ins-check" aria-hidden>□</span>{t}</li>
          ))}
        </ul>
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
