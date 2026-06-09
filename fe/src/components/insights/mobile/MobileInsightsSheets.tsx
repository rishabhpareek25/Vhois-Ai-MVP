import type { ReactNode } from "react";
import { INSIGHT_PACKS } from "../../../utils/insightPrompts";
import type { GeneratedInsights, InsightPackKey, InsightsFilters } from "../../../types/insights";

type SheetProps = { open: boolean; onClose: () => void; title: string; children: ReactNode };

function Sheet({ open, onClose, title, children }: SheetProps) {
  if (!open) return null;
  return (
    <div className="ins-sheet-root" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="ins-sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div className="ins-sheet-panel">
        <div className="ins-sheet-head">
          <h3>{title}</h3>
          <button type="button" className="ins-sheet-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="ins-sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function MobileInsightPacksSheet({
  open,
  packKey,
  onClose,
  onSelect,
}: {
  open: boolean;
  packKey: InsightPackKey;
  onClose: () => void;
  onSelect: (k: InsightPackKey) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Insight Packs">
      <div className="ins-sidebar-list">
        {INSIGHT_PACKS.map((p) => (
          <button
            key={p.key}
            type="button"
            className={`ins-sidebar-item ${packKey === p.key ? "active" : ""}`}
            onClick={() => {
              onSelect(p.key);
              onClose();
            }}
          >
            <span><strong>{p.label}</strong><em>{p.description}</em></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function MobileFiltersSheet({
  open,
  filters,
  onClose,
  onChange,
  onReset,
}: {
  open: boolean;
  filters: InsightsFilters;
  onClose: () => void;
  onChange: (f: Partial<InsightsFilters>) => void;
  onReset: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Filters">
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
            <select value={filters[key]} onChange={(e) => onChange({ [key]: e.target.value })}>
              <option value="all">All</option>
              <option value="flagged">Flagged</option>
              <option value="high">High</option>
            </select>
          </label>
        ))}
      </div>
      <button type="button" className="ins-link-btn" onClick={onReset}>Reset filters</button>
    </Sheet>
  );
}

export function MobileBenchmarksSheet({
  open,
  insights,
  onClose,
}: {
  open: boolean;
  insights: GeneratedInsights | null;
  onClose: () => void;
}) {
  const score = insights?.overallCallScore ?? 82;
  return (
    <Sheet open={open} onClose={onClose} title="Benchmarks">
      <ul className="ins-benchmark-list">
        <li><span>Avg. team call score</span><strong>74</strong></li>
        <li><span>Top quartile</span><strong>86</strong></li>
        <li className="highlight"><span>This call</span><strong>{score}</strong></li>
        <li><span>Agent rank</span><strong>12 / 57</strong></li>
      </ul>
    </Sheet>
  );
}

export function MobileExportSheet({
  open,
  onClose,
  onExport,
  disabled,
}: {
  open: boolean;
  onClose: () => void;
  onExport: (fmt: "pdf" | "scorecard" | "csv" | "share") => void;
  disabled?: boolean;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Quick Export">
      <div className="ins-export-grid">
        {(["pdf", "scorecard", "csv", "share"] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            className="ins-export-btn"
            disabled={disabled}
            onClick={() => {
              onExport(fmt);
              onClose();
            }}
          >
            {fmt === "pdf" ? "PDF Report" : fmt === "scorecard" ? "QA Scorecard" : fmt === "csv" ? "CSV Metrics" : "Share Link"}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function MobileInsightsActionBar({
  onPacks,
  onFilters,
  onBenchmarks,
  onExport,
}: {
  onPacks: () => void;
  onFilters: () => void;
  onBenchmarks: () => void;
  onExport: () => void;
}) {
  return (
    <nav className="ins-mobile-bar" aria-label="Insights actions">
      <button type="button" onClick={onPacks}>Packs</button>
      <button type="button" onClick={onFilters}>Filters</button>
      <button type="button" onClick={onBenchmarks}>Benchmarks</button>
      <button type="button" onClick={onExport}>Export</button>
    </nav>
  );
}
