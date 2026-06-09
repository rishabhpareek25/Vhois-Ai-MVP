import type {
  MinutesAudience,
  MinutesLength,
  MinutesTone,
  PromptFormat,
} from "../../types/minutes";

type Props = {
  prompt: string;
  customPromptEnabled: boolean;
  tone: MinutesTone;
  promptFormat: PromptFormat;
  audience: MinutesAudience;
  length: MinutesLength;
  includeNamedSpeakers: boolean;
  includeDecisions: boolean;
  includeActionItems: boolean;
  disabled?: boolean;
  generating?: boolean;
  collapsed?: boolean;
  onPromptChange: (v: string) => void;
  onCustomToggle: (v: boolean) => void;
  onToneChange: (v: MinutesTone) => void;
  onFormatChange: (v: PromptFormat) => void;
  onAudienceChange: (v: MinutesAudience) => void;
  onLengthChange: (v: MinutesLength) => void;
  onIncludeNamedSpeakers: (v: boolean) => void;
  onIncludeDecisions: (v: boolean) => void;
  onIncludeActionItems: (v: boolean) => void;
  onToggleCollapse?: () => void;
  onGenerate: () => void;
  generateLabel: string;
};

export function PromptEditorCard({
  prompt,
  customPromptEnabled,
  tone,
  promptFormat,
  audience,
  length,
  includeNamedSpeakers,
  includeDecisions,
  includeActionItems,
  disabled,
  generating,
  collapsed,
  onPromptChange,
  onCustomToggle,
  onToneChange,
  onFormatChange,
  onAudienceChange,
  onLengthChange,
  onIncludeNamedSpeakers,
  onIncludeDecisions,
  onIncludeActionItems,
  onToggleCollapse,
  onGenerate,
  generateLabel,
}: Props) {
  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);
  const shortcut = isMac ? "⌘ Enter" : "Ctrl + Enter";

  return (
    <section className={`mom-prompt-card ${collapsed ? "collapsed" : ""}`}>
      <div className="mom-prompt-card-head">
        <span className="mom-section-label">Prompt Editor</span>
        <div className="mom-prompt-card-head-right">
          <label className="mom-toggle-label">
            <input
              type="checkbox"
              checked={customPromptEnabled}
              disabled={disabled || generating}
              onChange={(e) => onCustomToggle(e.target.checked)}
            />
            Use custom prompt
          </label>
          {onToggleCollapse && (
            <button type="button" className="mom-link-btn" onClick={onToggleCollapse}>
              {collapsed ? "Expand" : "Collapse"}
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <>
          <textarea
            className="mom-prompt-textarea"
            rows={3}
            value={prompt}
            disabled={disabled || generating}
            placeholder="Describe the minutes you want generated…"
            onChange={(e) => onPromptChange(e.target.value)}
          />

          <div className="mom-prompt-controls">
            <label className="mom-prompt-field">
              <span>Tone</span>
              <select value={tone} disabled={disabled || generating} onChange={(e) => onToneChange(e.target.value as MinutesTone)}>
                <option value="professional">Professional</option>
                <option value="formal">Formal</option>
                <option value="friendly">Friendly</option>
                <option value="executive">Executive</option>
                <option value="concise">Concise</option>
              </select>
            </label>
            <label className="mom-prompt-field">
              <span>Format</span>
              <select value={promptFormat} disabled={disabled || generating} onChange={(e) => onFormatChange(e.target.value as PromptFormat)}>
                <option value="structured">Structured</option>
                <option value="bullet_points">Bullet points</option>
                <option value="narrative">Narrative</option>
                <option value="table_based">Table based</option>
              </select>
            </label>
            <label className="mom-prompt-field">
              <span>Audience</span>
              <select value={audience} disabled={disabled || generating} onChange={(e) => onAudienceChange(e.target.value as MinutesAudience)}>
                <option value="internal">Internal</option>
                <option value="client">Client</option>
                <option value="leadership">Leadership</option>
                <option value="technical">Technical</option>
                <option value="public">Public</option>
              </select>
            </label>
            <label className="mom-prompt-field">
              <span>Length</span>
              <select value={length} disabled={disabled || generating} onChange={(e) => onLengthChange(e.target.value as MinutesLength)}>
                <option value="brief">Brief</option>
                <option value="standard">Standard</option>
                <option value="detailed">Detailed</option>
              </select>
            </label>
          </div>

          <div className="mom-prompt-toggles">
            <label className="mom-toggle-pill">
              <input type="checkbox" checked={includeNamedSpeakers} disabled={disabled || generating} onChange={(e) => onIncludeNamedSpeakers(e.target.checked)} />
              Named speakers
            </label>
            <label className="mom-toggle-pill">
              <input type="checkbox" checked={includeDecisions} disabled={disabled || generating} onChange={(e) => onIncludeDecisions(e.target.checked)} />
              Decisions
            </label>
            <label className="mom-toggle-pill">
              <input type="checkbox" checked={includeActionItems} disabled={disabled || generating} onChange={(e) => onIncludeActionItems(e.target.checked)} />
              Action items
            </label>
          </div>

          <div className="mom-prompt-footer">
            <button
              type="button"
              className="mom-hero-generate-btn mom-prompt-run-btn"
              disabled={disabled || generating}
              onClick={onGenerate}
            >
              {generating ? (
                <>
                  <span className="mom-hero-spinner" aria-hidden />
                  Generating…
                </>
              ) : (
                generateLabel
              )}
            </button>
            <span className="mom-hero-shortcut">{shortcut}</span>
          </div>
        </>
      )}

      {collapsed && (
        <div className="mom-prompt-footer collapsed-footer">
          <button
            type="button"
            className="mom-hero-generate-btn mom-prompt-run-btn"
            disabled={disabled || generating}
            onClick={onGenerate}
          >
            {generating ? "Generating…" : generateLabel}
          </button>
        </div>
      )}
    </section>
  );
}
