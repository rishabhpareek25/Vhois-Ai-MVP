import { AudioWaveformLogo } from "../components/AudioWaveformLogo";
import { IconChevronRight } from "../components/icons/Icons";
import { useAuth } from "../auth/AuthProvider";

const METRICS = [
  { value: "20+", label: "Languages" },
  { value: "Real-time", label: "Transcription" },
  { value: "Enterprise", label: "Security" },
];

const PILLARS = [
  "Multilingual diarization",
  "AI minutes & insights",
  "Production-grade stack",
];

export function LoginPage() {
  const { signIn, signUp } = useAuth();

  return (
    <div className="login-portal">
      <div className="login-portal-bg" aria-hidden>
        <div className="login-v2-grid login-portal-grid-fade" />
        <div className="login-v2-orb login-v2-orb-1 login-portal-orb" />
        <div className="login-portal-scanline" />
      </div>

      <div className="login-portal-shell">
        <div className="login-portal-columns">
          <section className="login-portal-manifest">
            <div className="login-portal-logo">
              <div className="login-portal-sonar" aria-hidden>
                <span /><span /><span />
              </div>
              <AudioWaveformLogo size="xl" />
            </div>

            <div className="login-portal-copy">
              <div className="login-portal-badge">
                <span className="login-portal-live" aria-hidden />
                Enterprise Playground
              </div>
              <h1 className="login-portal-title">
                <span className="login-portal-headline-primary">VHOIS</span>
                <span className="login-portal-headline-accent">.AI</span>
              </h1>
              <p className="login-portal-lead">
                Where voice becomes intelligence. Validate transcription, AI workflows, and export pipelines in a live sandbox — the same engine that powers production.
              </p>
            </div>

            <div className="login-portal-pills">
              {PILLARS.map((p) => (
                <span key={p} className="login-portal-pill">{p}</span>
              ))}
            </div>

            <div className="login-portal-metrics">
              {METRICS.map((m) => (
                <div key={m.label}>
                  <span className="login-portal-metric-value">{m.value}</span>
                  <span className="login-portal-metric-label">{m.label}</span>
                </div>
              ))}
            </div>
          </section>

          <aside className="login-portal-access">
            <div className="login-portal-terminal">
              <span className="login-portal-corner login-portal-corner-tl" aria-hidden />
              <span className="login-portal-corner login-portal-corner-tr" aria-hidden />
              <span className="login-portal-corner login-portal-corner-bl" aria-hidden />
              <span className="login-portal-corner login-portal-corner-br" aria-hidden />

              <div className="login-portal-terminal-head">
                <span className="login-portal-terminal-status">Sandbox ready</span>
                <span className="login-portal-terminal-id">PG-001</span>
              </div>

              <p className="login-portal-terminal-eyebrow">Workspace access</p>
              <h2 className="login-portal-terminal-title">Enter the playground</h2>
              <p className="login-portal-terminal-sub">
                Authenticate to explore the full voice intelligence stack in an isolated environment.
              </p>

              <button type="button" className="login-v2-cta login-portal-cta" onClick={signIn}>
                Continue with SSO
                <IconChevronRight className="login-v2-cta-arrow" size={18} />
              </button>
              <button type="button" className="login-v2-cta login-v2-cta-secondary login-portal-cta" onClick={signUp}>
                Create account
              </button>

              <p className="login-portal-terminal-foot">
                Cognito SSO · Per-tenant isolation · No production data
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
