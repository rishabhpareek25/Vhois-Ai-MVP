import type { CriticalMoment } from "../../types/insights";

type Props = {
  moments: CriticalMoment[];
  loading?: boolean;
  mobile?: boolean;
  onSeek?: (seconds: number) => void;
};

export function CriticalMomentsTable({ moments, loading, mobile, onSeek }: Props) {
  if (loading) {
    return (
      <article className="ins-panel-card ins-panel-fill">
        <h3 className="ins-panel-title"><span className="ins-panel-num">G.</span> Critical Moments</h3>
        <div className="ins-skel-block tall" />
      </article>
    );
  }

  if (mobile) {
    return (
      <article className="ins-panel-card ins-panel-fill">
        <h3 className="ins-panel-title"><span className="ins-panel-num">G.</span> Critical Moments</h3>
        <div className="ins-moments-cards">
          {moments.map((m) => (
            <button
              key={m.id}
              type="button"
              className="ins-moment-card"
              onClick={() => m.timeSeconds != null && onSeek?.(m.timeSeconds)}
            >
              <div className="ins-moment-head">
                <span>{m.time}</span>
                <span className={`ins-sev-badge sev-${m.severity}`}>{m.severity}</span>
              </div>
              <strong>{m.event}</strong>
              <p>{m.note}</p>
            </button>
          ))}
        </div>
      </article>
    );
  }

  return (
    <article className="ins-panel-card ins-panel-fill">
      <h3 className="ins-panel-title"><span className="ins-panel-num">G.</span> Critical Moments</h3>
      <div className="ins-table-wrap">
        <table className="ins-moments-table">
          <thead>
            <tr>
              <th aria-label="Play" />
              <th>Time</th>
              <th>Event</th>
              <th>Severity</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {moments.map((m) => (
              <tr key={m.id}>
                <td>
                  <button
                    type="button"
                    className="ins-play-btn"
                    aria-label={`Go to ${m.time}`}
                    onClick={() => m.timeSeconds != null && onSeek?.(m.timeSeconds)}
                  >
                    ▶
                  </button>
                </td>
                <td>{m.time}</td>
                <td>{m.event}</td>
                <td><span className={`ins-sev-badge sev-${m.severity}`}>{m.severity}</span></td>
                <td>{m.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}
