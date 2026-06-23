import { usePreferences, type FontScale, type ThemeMode } from "../context/PreferencesContext";
import { useFeatureAccess } from "../context/FeatureAccessContext";
import { FeatureUnlockCard } from "../components/profile/FeatureUnlockCard";
import { IconChevronLeft } from "../components/icons/Icons";
import { useAuth } from "../auth/AuthProvider";

type Props = {
  onBack: () => void;
};

const FONT_OPTIONS: { value: FontScale; label: string }[] = [
  { value: 14, label: "Small" },
  { value: 16, label: "Default" },
  { value: 18, label: "Large" },
  { value: 20, label: "Extra Large" },
];

export function ProfilePage({ onBack }: Props) {
  const { user } = useAuth();
  const { firstName, setFirstName, lastName, setLastName, fontScale, setFontScale, theme, setTheme } = usePreferences();
  const { liveStream, googleMeet, unlockVersion, unlock, setEnabled } = useFeatureAccess();

  return (
    <div className="cap-page profile-page">
      <header className="cap-header">
        <button type="button" className="back-link" onClick={onBack}>
          <IconChevronLeft size={14} /> Back
        </button>
      </header>

      <div className="cap-workspace">
        <aside className="cap-config">
          <div className="cap-config-head">
            <div>
              <h2 className="cap-config-title">Profile</h2>
              <p className="cap-config-sub">Manage your identity &amp; preferences</p>
            </div>
          </div>
          
          <div className="cap-config-block" style={{ marginTop: "1rem" }}>
            <label className="cap-config-label">Account details</label>
            <div className="cap-speaker-detail">
              <label>Email address</label>
              <input type="text" value={user?.email ?? ""} disabled style={{ opacity: 0.7 }} />
            </div>
          </div>

          <p className="cap-config-foot">Settings update automatically across your workspace.</p>
        </aside>

        <div className="cap-main" style={{ padding: "1.35rem 1.5rem" }}>
          
          <div className="cap-main-head-copy" style={{ marginBottom: "2rem" }}>
            <div>
              <h2 className="cap-config-title">Personal Details</h2>
              <p className="cap-config-sub">Used to identify you in the playground</p>
            </div>
          </div>

          <div style={{ display: "flex", gap: "1rem", marginBottom: "3rem", maxWidth: "600px" }}>
            <div className="cap-config-block" style={{ flex: 1 }}>
              <label className="cap-config-label" htmlFor="firstName">First Name</label>
              <input 
                id="firstName"
                className="cap-config-select" 
                style={{ backgroundImage: "none", paddingRight: "0.75rem", cursor: "text" }}
                type="text" 
                value={firstName} 
                onChange={(e) => setFirstName(e.target.value)} 
                placeholder="E.g. Jane"
              />
            </div>
            <div className="cap-config-block" style={{ flex: 1 }}>
              <label className="cap-config-label" htmlFor="lastName">Last Name</label>
              <input 
                id="lastName"
                className="cap-config-select" 
                style={{ backgroundImage: "none", paddingRight: "0.75rem", cursor: "text" }}
                type="text" 
                value={lastName} 
                onChange={(e) => setLastName(e.target.value)} 
                placeholder="E.g. Doe"
              />
            </div>
          </div>

          <div className="cap-main-head-copy" style={{ marginBottom: "1.5rem" }}>
            <div>
              <h2 className="cap-config-title">Playground Customization</h2>
              <p className="cap-config-sub">Tailor the visual experience</p>
            </div>
          </div>

          <div className="cap-config-block" style={{ maxWidth: "600px", marginBottom: "1.25rem" }}>
            <label className="cap-config-label">Appearance</label>
            <div className="cap-speaker-modes" role="radiogroup" aria-label="Theme">
              {(["light", "dark"] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={theme === mode}
                  className={`cap-speaker-mode ${theme === mode ? "active" : ""}`}
                  onClick={() => setTheme(mode)}
                >
                  <span className="cap-speaker-mode-text">{mode === "light" ? "Light" : "Dark"}</span>
                  <span className="cap-speaker-mode-hint">{mode === "light" ? "Ocean slate" : "Midnight pro"}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="cap-config-block" style={{ maxWidth: "600px" }}>
            <label className="cap-config-label">Global Font Scale</label>
            <div className="cap-speaker-modes" role="radiogroup" aria-label="Font scale">
              {FONT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={fontScale === opt.value}
                  className={`cap-speaker-mode ${fontScale === opt.value ? "active" : ""}`}
                  onClick={() => setFontScale(opt.value)}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                >
                  <span className="cap-speaker-mode-text">
                    <strong style={{ fontSize: `${opt.value}px` }}>{opt.label}</strong>
                    <span>Scale UI to {opt.value}px base</span>
                  </span>
                  <span className="cap-speaker-mode-dot" aria-hidden />
                </button>
              ))}
            </div>
          </div>

          <div className="cap-main-head-copy" style={{ marginBottom: "1rem", marginTop: "1rem" }}>
            <div>
              <h2 className="cap-config-title">Beta Features</h2>
              <p className="cap-config-sub">Unlock with an access code · version {unlockVersion}</p>
            </div>
          </div>

          <div className="feat-grid" style={{ maxWidth: "600px", marginBottom: "2.5rem" }}>
            <FeatureUnlockCard
              title="Live Stream"
              description="Real-time transcription studio with live diarization."
              feature="live_stream"
              gate={liveStream}
              onUnlock={unlock}
              onToggle={setEnabled}
            />
            <FeatureUnlockCard
              title="Google Meet Bot"
              description="Invite a bot to record and transcribe Meet or Zoom calls."
              feature="google_meet"
              gate={googleMeet}
              onUnlock={unlock}
              onToggle={setEnabled}
            />
          </div>

        </div>
      </div>
    </div>
  );
}
