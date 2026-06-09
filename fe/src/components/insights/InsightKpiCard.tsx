import type { InsightKpi } from "../../types/insights";

type Props = { kpi: InsightKpi; loading?: boolean };

function MiniSparkline({ data }: { data: number[] }) {
  const w = 56;
  const h = 22;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1 || 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg className="ins-kpi-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function InsightKpiCard({ kpi, loading }: Props) {
  if (loading) {
    return (
      <article className={`ins-kpi-card tone-${kpi.tone} loading`}>
        <div className="ins-skel-line w60" />
        <div className="ins-skel-line w40" />
      </article>
    );
  }
  return (
    <article className={`ins-kpi-card tone-${kpi.tone}`}>
      <span className="ins-kpi-label">{kpi.label}</span>
      <div className="ins-kpi-value-row">
        <span className="ins-kpi-value">
          {kpi.value}
          {kpi.suffix && <em>{kpi.suffix}</em>}
        </span>
        {kpi.delta && (
          <span className={`ins-kpi-delta dir-${kpi.deltaDirection ?? "neutral"}`}>{kpi.delta}</span>
        )}
      </div>
      {kpi.sparkline && <MiniSparkline data={kpi.sparkline} />}
    </article>
  );
}
