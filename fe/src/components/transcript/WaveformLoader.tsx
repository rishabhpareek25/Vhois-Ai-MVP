type Props = {
  label?: string;
  compact?: boolean;
  expanded?: boolean;
};

export function WaveformLoader({
  label = "Preparing waveform…",
  compact,
  expanded,
}: Props) {
  const bars = [0.35, 0.55, 0.8, 1, 0.72, 0.9, 0.5, 0.65, 0.85, 0.45, 0.7, 0.95, 0.6, 0.75, 0.5, 0.88, 0.4, 0.68, 0.82, 0.55, 0.7, 0.45, 0.9, 0.6];

  return (
    <div
      className={`tx-wave-loader ${compact ? "compact" : ""} ${expanded ? "expanded" : ""}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="tx-wave-loader-glow" aria-hidden />
      <div className="tx-wave-loader-scan" aria-hidden />
      <div className="tx-wave-loader-bars" aria-hidden>
        {bars.map((h, i) => (
          <span
            key={i}
            className="tx-wave-loader-bar"
            style={{
              ["--h" as string]: `${h}`,
              ["--d" as string]: `${(i % 5) * 0.12}s`,
            }}
          />
        ))}
      </div>
      <div className="tx-wave-loader-foot">
        <span className="tx-wave-loader-ring" aria-hidden />
        <span className="tx-wave-loader-label">{label}</span>
      </div>
    </div>
  );
}
