import type { InsightKpi } from "../../types/insights";
import { InsightKpiCard } from "./InsightKpiCard";

type Props = { kpis: InsightKpi[]; loading?: boolean };

export function InsightsKpiStrip({ kpis, loading }: Props) {
  if (loading && kpis.length === 0) {
    return (
      <div className="ins-kpi-strip">
        {Array.from({ length: 4 }, (_, i) => (
          <article key={i} className="ins-kpi-card tone-purple loading">
            <div className="ins-skel-line w60" />
            <div className="ins-skel-line w40" />
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="ins-kpi-strip">
      {kpis.map((k) => (
        <InsightKpiCard key={k.key} kpi={k} loading={loading} />
      ))}
    </div>
  );
}
