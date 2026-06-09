import type { ConversationBreakdown, OutcomePrediction, SentimentPoint } from "../../types/insights";

export function SentimentEnergyTimeline({ points }: { points: SentimentPoint[] }) {
  if (!points.length) return <p className="ins-empty-hint">No timeline data</p>;
  const w = 520;
  const h = 140;
  const pad = 24;
  const maxT = Math.max(...points.map((p) => p.time), 1);
  const toX = (t: number) => pad + ((w - pad * 2) * t) / maxT;
  const toY = (v: number) => pad + (h - pad * 2) * (1 - v / 100);

  const agentPts = points.map((p) => `${toX(p.time)},${toY(p.agentSentiment)}`).join(" ");
  const custPts = points.map((p) => `${toX(p.time)},${toY(p.customerSentiment)}`).join(" ");

  return (
    <div className="ins-chart-wrap">
      <svg className="ins-line-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Sentiment timeline">
        <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="rgba(255,255,255,0.08)" />
        <polyline points={agentPts} fill="none" stroke="#38bdf8" strokeWidth="2" />
        <polyline points={custPts} fill="none" stroke="#eab308" strokeWidth="2" />
        {points.filter((_, i) => i % 3 === 0).map((p, i) =>
          (p.tension ?? 0) > 50 ? (
            <circle key={i} cx={toX(p.time)} cy={toY(p.tension ?? 0)} r="3" fill="#ef4444" opacity="0.7" />
          ) : null
        )}
      </svg>
      <div className="ins-chart-legend">
        <span><i className="dot agent" /> Agent sentiment</span>
        <span><i className="dot customer" /> Customer sentiment</span>
        <span><i className="dot tension" /> Tension spikes</span>
      </div>
    </div>
  );
}

export function ConversationBreakdownChart({ data }: { data: ConversationBreakdown }) {
  const slices = [
    { label: "Agent", pct: data.agentTalkPercent, color: "#38bdf8" },
    { label: "Customer", pct: data.customerTalkPercent, color: "#7c5cff" },
    { label: "Silence", pct: data.silencePercent, color: "#64748b" },
    { label: "Overlap", pct: data.overlapPercent, color: "#f59e0b" },
  ];
  let offset = 0;
  const r = 36;
  const cx = 44;
  const cy = 44;
  const circ = 2 * Math.PI * r;

  return (
    <div className="ins-breakdown">
      <svg viewBox="0 0 88 88" className="ins-donut" aria-hidden>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="12" />
        {slices.map((s, i) => {
          const dash = (s.pct / 100) * circ;
          const el = (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="12"
              strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${cx} ${cy})`}
            />
          );
          offset += dash;
          return el;
        })}
      </svg>
      <div className="ins-breakdown-meta">
        <div className="ins-breakdown-total">
          <span>Total Talk Time</span>
          <strong>{data.totalTalkTime}</strong>
        </div>
        <ul className="ins-breakdown-list">
          {slices.map((s) => (
            <li key={s.label}>
              <span className="dot" style={{ background: s.color }} />
              {s.label}: {s.pct}%
            </li>
          ))}
        </ul>
        {data.longestMonologueDuration && (
          <p className="ins-breakdown-foot">
            Longest monologue: {data.longestMonologueSpeaker} {data.longestMonologueDuration}
            {data.averageResponseTime && ` · Avg. response: ${data.averageResponseTime}`}
          </p>
        )}
      </div>
    </div>
  );
}

function Gauge({ value, label, sub }: { value: number; label: string; sub: string }) {
  const pct = Math.min(100, Math.max(0, value)) / 100;
  const r = 40;
  const circ = Math.PI * r;
  return (
    <div className="ins-gauge">
      <svg viewBox="0 0 100 56" aria-hidden>
        <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" strokeLinecap="round" />
        <path
          d="M 10 50 A 40 40 0 0 1 90 50"
          fill="none"
          stroke="#7c5cff"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${circ * pct} ${circ}`}
        />
      </svg>
      <span className="ins-gauge-val">{value}%</span>
      <span className="ins-gauge-label">{label}</span>
      <span className="ins-gauge-sub">{sub}</span>
    </div>
  );
}

export function OutcomePredictionGauges({ data }: { data: OutcomePrediction }) {
  return (
    <div className="ins-gauges-row">
      <Gauge value={data.conversionLikelihood} label="Conversion likelihood" sub={data.conversionLabel} />
      <Gauge value={data.escalationRisk} label="Escalation risk" sub={data.escalationLabel} />
      <Gauge value={data.followUpUrgency} label="Follow-up urgency" sub={data.followUpLabel} />
      <div className="ins-confidence">
        <span>Prediction confidence: {data.predictionConfidence}%</span>
        <div className="ins-confidence-bar">
          <div style={{ width: `${data.predictionConfidence}%` }} />
        </div>
      </div>
    </div>
  );
}
