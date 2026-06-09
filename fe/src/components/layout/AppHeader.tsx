import type { ReactNode } from "react";

type Props = {
  backLabel?: string;
  onBack?: () => void;
  right?: ReactNode;
};

export function AppHeader({ backLabel, onBack, right }: Props) {
  return (
    <header className="app-header">
      <div className="header-left">
        {onBack ? (
          <button type="button" className="header-back" onClick={onBack}>
            ← {backLabel ?? "Back"}
          </button>
        ) : (
          <a href="https://www.vhoisai.in" className="header-logo" target="_blank" rel="noopener noreferrer">
            <div className="header-logo-icon">
              <div className="header-waveform">
                <span /><span /><span /><span /><span />
              </div>
            </div>
            <div>
              <div className="header-title">Vhois.ai</div>
              <div className="header-subtitle">Meeting Intelligence</div>
            </div>
          </a>
        )}
      </div>
      <div className="header-right">
        {right}
        <span className="header-badge">INTEL v1</span>
      </div>
    </header>
  );
}
