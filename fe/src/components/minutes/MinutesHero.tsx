type Props = {
  generateLabel: string;
};

/** Compact studio header — generate action lives in the prompt editor only. */
export function MinutesHero({ generateLabel }: Props) {
  return (
    <section className="mom-hero-card mom-hero-card-compact">
      <div className="mom-hero-card-body">
        <div className="mom-hero-card-icon" aria-hidden>✦</div>
        <div>
          <h2 className="mom-hero-card-title">AI Minutes Studio</h2>
          <p className="mom-hero-card-sub">
            Choose a template, refine the prompt, then run <strong>{generateLabel}</strong> below.
          </p>
        </div>
      </div>
    </section>
  );
}
