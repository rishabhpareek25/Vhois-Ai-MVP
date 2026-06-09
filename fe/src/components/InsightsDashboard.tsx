import { Collapsible } from "./Collapsible";
import type { MeetingInsights, MomContent, CustomInsightItem } from "../types";
import { VizChart } from "./VizChart";

type Props = { mom: MomContent; insights?: MeetingInsights | null };

const TONE_LABEL: Record<string, string> = {
  positive: "Positive",
  negative: "Negative",
  neutral: "Neutral",
  mixed: "Mixed",
};

export function InsightsDashboard({ mom, insights }: Props) {
  const engagement = insights?.engagement_score ?? 0;
  const decisions = insights?.decision_count ?? mom.decisions?.length ?? 0;
  const actions = insights?.action_count ?? mom.action_items?.length ?? 0;
  const tone = insights?.overall_sentiment ?? "neutral";
  const risk = insights?.risk_level ?? "low";
  const ra = insights?.response_analysis;

  return (
    <div className="insights-dash">
      <div className="dash-kpi-row">
        <div className="kpi-card kpi-hero">
          <div className="kpi-ring" style={{ "--pct": `${engagement}%` } as React.CSSProperties}>
            <span className="kpi-ring-val">{engagement || "—"}</span>
          </div>
          <div className="kpi-meta">
            <span className="kpi-label">Engagement</span>
            <span className="kpi-sub">Meeting energy score</span>
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-num">{decisions}</span>
          <span className="kpi-label">Decisions</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-num">{actions}</span>
          <span className="kpi-label">Action items</span>
        </div>
        <div className={`kpi-card kpi-tone tone-${tone}`}>
          <span className="kpi-num kpi-text">{TONE_LABEL[tone] ?? tone}</span>
          <span className="kpi-label">Overall tone</span>
        </div>
        <div className={`kpi-card kpi-risk risk-${risk}`}>
          <span className="kpi-num kpi-text">{risk}</span>
          <span className="kpi-label">Risk level</span>
        </div>
      </div>

      <div className="dash-row-2">
        {ra && (
          <section className="dash-panel dash-sentiment">
            <header className="dash-panel-head">
              <h3>Response pulse</h3>
              <div className="sentiment-pills">
                <span className="sp sp-pos">{ra.positive_pct}%</span>
                <span className="sp sp-neu">{ra.neutral_pct}%</span>
                <span className="sp sp-neg">{ra.negative_pct}%</span>
              </div>
            </header>
            <p className="dash-panel-body">{ra.summary}</p>
            <div className="sentiment-bar-pro">
              <div className="sb sb-pos" style={{ width: `${ra.positive_pct}%` }} title="Positive" />
              <div className="sb sb-neu" style={{ width: `${ra.neutral_pct}%` }} title="Neutral" />
              <div className="sb sb-neg" style={{ width: `${ra.negative_pct}%` }} title="Negative" />
            </div>
            <div className="sentiment-keys">
              <span>Positive</span><span>Neutral</span><span>Negative</span>
            </div>
          </section>
        )}

        {insights?.talk_balance?.length ? (
          <section className="dash-panel">
            <header className="dash-panel-head"><h3>Talk balance</h3></header>
            <div className="talk-dash">
              {insights.talk_balance.map((t, i) => (
                <div key={i} className="talk-dash-row">
                  <div className="talk-dash-label">
                    <span className="talk-dot" style={{ background: `hsl(${i * 80 + 160}, 60%, 55%)` }} />
                    <span>{t.speaker}</span>
                  </div>
                  <div className="talk-dash-bar">
                    <div style={{ width: `${t.share_pct}%`, background: `hsl(${i * 80 + 160}, 60%, 45%)` }} />
                  </div>
                  <span className="talk-dash-pct">{t.share_pct}%</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="dash-row-2">
        {insights?.key_themes?.length ? (
          <section className="dash-panel">
            <header className="dash-panel-head"><h3>Key themes</h3></header>
            <div className="theme-dash">{insights.key_themes.map((t, i) => (
              <span key={i} className="theme-tag" style={{ animationDelay: `${i * 0.05}s` }}>{t}</span>
            ))}</div>
          </section>
        ) : null}

        {insights?.behavioral_insights?.length ? (
          <section className="dash-panel">
            <header className="dash-panel-head"><h3>Behavioral signals</h3></header>
            <ul className="signal-list">
              {insights.behavioral_insights.map((p, i) => (
                <li key={i}><span className="signal-idx">{String(i + 1).padStart(2, "0")}</span>{p}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {mom.speaker_insights?.length ? (
        <section className="dash-panel dash-speakers-panel">
          <header className="dash-panel-head"><h3>Per-speaker analysis</h3></header>
          <div className="speaker-dash-grid">
            {mom.speaker_insights.map((ins, i) => (
              <article key={i} className={`speaker-dash-card s-${ins.sentiment}`}>
                <header>
                  <span className="speaker-dash-name">{ins.speaker}</span>
                  <span className={`sent-chip s-${ins.sentiment}`}>{ins.sentiment}</span>
                </header>
                <ul>{ins.main_points.map((p, j) => <li key={j}>{p}</li>)}</ul>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function CustomInsightBlock({ ci }: { ci: CustomInsightItem }) {
  return (
    <Collapsible title={ci.title} defaultOpen>
      {ci.summary && <p className="custom-insight-summary">{ci.summary}</p>}
      <div className="viz-grid">{ci.visualizations?.map((v, i) => <VizChart key={i} viz={v} />)}</div>
      {ci.highlights?.length > 0 && (
        <ul className="insight-list">{ci.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
      )}
    </Collapsible>
  );
}
