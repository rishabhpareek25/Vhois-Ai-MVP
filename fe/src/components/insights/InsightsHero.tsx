type Props = {
  generating: boolean;
  disabled?: boolean;
  onGenerate: () => void;
  onRerun: () => void;
};

export function InsightsHero({ generating, disabled, onGenerate, onRerun }: Props) {
  return (
    <section className="ins-hero-card">
      <div className="ins-hero-body">
        <div className="ins-hero-icon" aria-hidden>◎</div>
        <div>
          <h2 className="ins-hero-title">AI Call Intelligence</h2>
          <p className="ins-hero-sub">
            Surveillance-grade analytics for agent performance, customer behavior, and call outcomes.
          </p>
        </div>
      </div>
      <div className="ins-hero-actions">
        <button
          type="button"
          className="ins-btn-primary"
          disabled={disabled || generating}
          onClick={onGenerate}
        >
          {generating ? (
            <>
              <span className="ins-spinner" aria-hidden />
              Generating…
            </>
          ) : (
            "Generate Insights"
          )}
        </button>
        <button type="button" className="ins-btn-secondary" disabled={disabled || generating} onClick={onRerun}>
          Re-run analysis
        </button>
      </div>
    </section>
  );
}
