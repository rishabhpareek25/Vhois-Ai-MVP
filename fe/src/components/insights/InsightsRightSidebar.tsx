import { INSIGHT_PACKS } from "../../utils/insightPrompts";
import type { GeneratedInsights, InsightPackKey, InsightsFilters } from "../../types/insights";

type Props = {
  packKey: InsightPackKey;
  filters: InsightsFilters;
  insights: GeneratedInsights | null;
  canExport?: boolean;
  onSelectPack: (k: InsightPackKey) => void;
  onFilterChange: (f: Partial<InsightsFilters>) => void;
  onResetFilters: () => void;
  onExport: (fmt: "pdf" | "scorecard" | "csv" | "share") => void;
};

export function InsightsRightSidebar({
  packKey,
  filters,
  insights,
  canExport = false,
  onSelectPack,
  onFilterChange,
  onResetFilters,
  onExport,
}: Props) {
  const score = insights?.overallCallScore;
  return (
    <aside className="ins-sidebar">
      <section className="ins-sidebar-panel">
        <div className="ins-sidebar-head">
          <span className="ins-section-label">Insight Packs</span>
          <button type="button" className="ins-link-btn">Manage</button>
        </div>
        <div className="ins-sidebar-list">
          {INSIGHT_PACKS.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`ins-sidebar-item ${packKey === p.key ? "active" : ""}`}
              onClick={() => onSelectPack(p.key)}
            >
              <span>
                <strong>{p.label}</strong>
                <em>{p.description}</em>
              </span>
              {packKey === p.key && <span className="ins-check">✓</span>}
            </button>
          ))}
        </div>
      </section>

      <section className="ins-sidebar-panel">
        <div className="ins-sidebar-head">
          <span className="ins-section-label">Filters</span>
        </div>
        <div className="ins-filter-grid">
          {(
            [
              ["agentView", "Agent view"],
              ["customerView", "Customer view"],
              ["sentiment", "Sentiment"],
              ["objections", "Objections"],
              ["compliance", "Compliance"],
              ["riskEvents", "Risk events"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="ins-filter-field">
              <span>{label}</span>
              <select value={filters[key]} onChange={(e) => onFilterChange({ [key]: e.target.value })}>
                <option value="all">All</option>
                <option value="flagged">Flagged</option>
                <option value="high">High</option>
              </select>
            </label>
          ))}
        </div>
        <button type="button" className="ins-link-btn ins-reset-filters" onClick={onResetFilters}>
          Reset filters
        </button>
      </section>

      <section className="ins-sidebar-panel">
        <div className="ins-sidebar-head">
          <span className="ins-section-label">Benchmarks</span>
        </div>
        <ul className="ins-benchmark-list">
          <li><span>Avg. team call score</span><strong>74</strong></li>
          <li><span>Top quartile</span><strong>86</strong></li>
          <li className="highlight"><span>This call</span><strong>{score ?? "—"}</strong></li>
          <li><span>Agent rank</span><strong>12 / 57</strong></li>
        </ul>
      </section>

      <section className="ins-sidebar-panel">
        <div className="ins-sidebar-head">
          <span className="ins-section-label">Quick Export</span>
        </div>
        <div className="ins-export-grid">
          <button type="button" className="ins-export-btn" disabled={!canExport} onClick={() => onExport("pdf")}>PDF Report</button>
          <button type="button" className="ins-export-btn" disabled={!canExport} onClick={() => onExport("scorecard")}>QA Scorecard</button>
          <button type="button" className="ins-export-btn" disabled={!canExport} onClick={() => onExport("csv")}>CSV Metrics</button>
          <button type="button" className="ins-export-btn" disabled={!canExport} onClick={() => onExport("share")}>Share Link</button>
        </div>
      </section>
    </aside>
  );
}
