import type { CustomInsightItem } from "../../types";
import { VizChart } from "../VizChart";

type Props = {
  items: CustomInsightItem[];
  loading?: boolean;
};

export function CustomInsightSections({ items, loading }: Props) {
  if (loading) {
    return (
      <section className="ins-section ins-section-full">
        <div className="ins-skel-block tall" />
      </section>
    );
  }

  if (!items.length) return null;

  return (
    <>
      {items.map((item, idx) => (
        <section key={item.id} className="ins-section ins-section-full ins-custom-section">
          <article className="ins-panel-card ins-custom-insight-card">
            <h3 className="ins-panel-title">
              <span className="ins-panel-num">+{idx + 1}.</span> {item.title}
            </h3>
            {item.prompt && (
              <p className="ins-custom-prompt-label">
                <span className="ins-custom-prompt-tag">Custom prompt</span>
                {item.prompt}
              </p>
            )}
            {item.summary && <p className="custom-insight-summary">{item.summary}</p>}
            {item.visualizations?.length > 0 && (
              <div className="viz-grid">
                {item.visualizations.map((v, i) => (
                  <VizChart key={i} viz={v} />
                ))}
              </div>
            )}
            {item.highlights?.length > 0 && (
              <ul className="insight-list">
                {item.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            )}
          </article>
        </section>
      ))}
    </>
  );
}
