import { useState } from "react";
import type { FeatureGate } from "../../context/FeatureAccessContext";

type Props = {
  title: string;
  description: string;
  feature: "live_stream" | "google_meet";
  gate: FeatureGate;
  onUnlock: (feature: "live_stream" | "google_meet", code: string) => Promise<void>;
  onToggle: (feature: "live_stream" | "google_meet", enabled: boolean) => Promise<void>;
};

export function FeatureUnlockCard({ title, description, feature, gate, onUnlock, onToggle }: Props) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleUnlock = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onUnlock(feature, code.trim());
      setCode("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (enabled: boolean) => {
    setBusy(true);
    setError("");
    try {
      await onToggle(feature, enabled);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={`feat-card ${gate.locked ? "locked" : "unlocked"}`}>
      <div className="feat-card-head">
        <div>
          <h3 className="feat-card-title">{title}</h3>
          <p className="feat-card-desc">{description}</p>
        </div>
        <span className={`feat-badge ${gate.locked ? "locked" : gate.enabled ? "on" : "off"}`}>
          {gate.locked ? "Locked" : gate.enabled ? "Active" : "Off"}
        </span>
      </div>

      {gate.locked ? (
        <div className="feat-unlock-row">
          <input
            type="password"
            className="feat-code-input"
            placeholder="Enter access code"
            value={code}
            disabled={busy}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void handleUnlock()}
          />
          <button type="button" className="btn btn-sm" disabled={busy || !code.trim()} onClick={() => void handleUnlock()}>
            {busy ? "…" : "Unlock"}
          </button>
        </div>
      ) : (
        <label className="feat-toggle">
          <input
            type="checkbox"
            checked={gate.enabled}
            disabled={busy}
            onChange={(e) => void handleToggle(e.target.checked)}
          />
          <span>Show in app navigation</span>
        </label>
      )}

      {error && <p className="feat-error">{error}</p>}
    </article>
  );
}
