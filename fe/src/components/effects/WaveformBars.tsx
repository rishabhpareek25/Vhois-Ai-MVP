export function WaveformBars({ active, large }: { active: boolean; large?: boolean }) {
  const heights = [6, 14, 22, 16, 10, 24, 18, 8, 20, 12, 26, 14, 22, 10, 18, 8, 24, 16];
  return (
    <div className={`waveform-viz ${large ? "waveform-viz-lg" : ""}`} style={{ opacity: active ? 1 : 0.25 }}>
      {heights.map((h, i) => (
        <div
          key={i}
          className="bar"
          style={{
            height: `${h}px`,
            animationDelay: `${i * 0.07}s`,
            animationPlayState: active ? "running" : "paused",
          }}
        />
      ))}
    </div>
  );
}
