import type { Visualization } from "../types";

function BarChart({ v }: { v: Visualization }) {
  const max = Math.max(...v.values, 1);
  return (
    <div className="viz-chart viz-bar">
      <h4>{v.title}</h4>
      <div className="viz-bars">
        {v.labels.map((label, i) => (
          <div key={i} className="viz-bar-row">
            <span className="viz-bar-label">{label}</span>
            <div className="viz-bar-track"><div style={{ width: `${(v.values[i] / max) * 100}%` }} /></div>
            <span className="viz-bar-val">{v.values[i]}{v.unit}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PieChart({ v }: { v: Visualization }) {
  const total = v.values.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const colors = ["#fafafa", "#a1a1aa", "#6ee7a0", "#fbbf24", "#f87171"];
  const slices = v.values.map((val, i) => {
    const pct = val / total;
    acc += pct;
    return { label: v.labels[i], pct, color: colors[i % colors.length], val };
  });
  const gradient = slices.map((s, i) => {
    const startPct = slices.slice(0, i).reduce((a, x) => a + x.pct, 0) * 100;
    const endPct = startPct + s.pct * 100;
    return `${s.color} ${startPct}% ${endPct}%`;
  }).join(", ");

  return (
    <div className="viz-chart viz-pie">
      <h4>{v.title}</h4>
      <div className="viz-pie-wrap">
        <div className="viz-pie-donut" style={{ background: `conic-gradient(${gradient})` }} />
        <ul className="viz-pie-legend">
          {slices.map((s, i) => (
            <li key={i}><span style={{ background: s.color }} />{s.label} ({Math.round(s.pct * 100)}%)</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function KpiChart({ v }: { v: Visualization }) {
  return (
    <div className="viz-chart viz-kpi">
      <h4>{v.title}</h4>
      <div className="viz-kpi-grid">
        {v.labels.map((label, i) => (
          <div key={i} className="viz-kpi-cell">
            <strong>{v.values[i]}{v.unit}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function VizChart({ viz }: { viz: Visualization }) {
  if (viz.type === "pie" || viz.type === "donut") return <PieChart v={viz} />;
  if (viz.type === "kpi") return <KpiChart v={viz} />;
  return <BarChart v={viz} />;
}
