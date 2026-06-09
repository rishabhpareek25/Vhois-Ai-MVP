export function Loader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="loader-wrap">
      <div className="loader-ring" aria-hidden />
      <p className="loader-label">{label}</p>
    </div>
  );
}
