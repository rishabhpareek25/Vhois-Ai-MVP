import type { SignalItem } from "../../types/insights";

function SignalList({ items }: { items: SignalItem[] }) {
  return (
    <ul className="ins-signal-list">
      {items.map((s, i) => (
        <li key={i} className={`sev-${s.severity}`}>
          <span className="ins-signal-label">{s.label}</span>
          <span className="ins-signal-value">{s.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function AgentQualitySignalsCard({ items, loading }: { items: SignalItem[]; loading?: boolean }) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">C.</span> Agent Quality Signals</h3>
      {loading ? <div className="ins-skel-block" /> : <SignalList items={items} />}
    </article>
  );
}

export function CustomerBehaviorSignalsCard({ items, loading }: { items: SignalItem[]; loading?: boolean }) {
  return (
    <article className="ins-panel-card">
      <h3 className="ins-panel-title"><span className="ins-panel-num">D.</span> Customer Behavior Signals</h3>
      {loading ? <div className="ins-skel-block" /> : <SignalList items={items} />}
    </article>
  );
}
