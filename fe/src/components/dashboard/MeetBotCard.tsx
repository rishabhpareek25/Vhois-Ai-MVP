import { useState } from "react";
import { IconMic } from "../icons/Icons";

type Props = {
  onJoin: (meetUrl: string) => Promise<void>;
  busy?: boolean;
};

export function MeetBotCard({ onJoin, busy }: Props) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const trimmed = url.trim();
    if (!trimmed) return;
    
    // Basic validation
    if (!trimmed.includes("meet.google.com/") && !trimmed.includes("zoom.us/j/")) {
      setError("Please enter a valid Google Meet or Zoom link.");
      return;
    }
    
    onJoin(trimmed).catch((err) => {
      setError(err instanceof Error ? err.message : "Failed to join meeting.");
    });
  };

  return (
    <div className="card meet-bot-card" style={{ marginBottom: "1.5rem" }}>
      <div className="card-header">
        <h3 className="card-title">
          <span style={{ marginRight: "0.5rem", verticalAlign: "middle" }}>
            <IconMic size={18} />
          </span>
          Invite Vhois AI Notetaker
        </h3>
        <p className="card-subtitle">
          Paste a Google Meet link and we'll send a bot to automatically record and transcribe your meeting.
        </p>
      </div>
      <div className="card-body">
        <form onSubmit={handleSubmit} className="bot-form" style={{ display: "flex", gap: "0.5rem" }}>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            disabled={busy}
            className="input"
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary" disabled={busy || !url.trim()}>
            {busy ? "Sending Bot..." : "Join Meeting"}
          </button>
        </form>
        {error && <p className="error-text" style={{ marginTop: "0.5rem", color: "var(--c-danger)" }}>{error}</p>}
      </div>
    </div>
  );
}
