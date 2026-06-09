import type { InsightKpi } from "../../types/insights";
import { InsightKpiCard } from "./InsightKpiCard";

type Props = { kpis: InsightKpi[]; loading?: boolean };

export function InsightsKpiStrip({ kpis, loading }: Props) {
  return (
    <div className="ins-kpi-strip">
      {kpis.map((k) => (
        <InsightKpiCard key={k.key} kpi={k} loading={loading} />
      ))}
    </div>
  );
}
