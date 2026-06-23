import { AI_SUGGESTION_CHIPS, ANALYSIS_DEPTHS, DEFAULT_INSIGHT_PROMPT } from "../../utils/insightPrompts";
import { INSIGHT_PACKS } from "../../utils/insightPrompts";
import type { AnalysisDepth, InsightPackKey } from "../../types/insights";

type Props = {
  prompt: string;
  packKey: InsightPackKey;
  depth: AnalysisDepth;
  includeEvidence: boolean;
  includeCoaching: boolean;
  includeRisk: boolean;
  activeChip: string | null;
  generating: boolean;
  collapsed?: boolean;
  onPromptChange: (v: string) => void;
  onPackChange: (k: InsightPackKey) => void;
  onDepthChange: (d: AnalysisDepth) => void;
  onIncludeEvidence: (v: boolean) => void;
  onIncludeCoaching: (v: boolean) => void;
  onIncludeRisk: (v: boolean) => void;
  onChipSelect: (id: string, prompt: string) => void;
  onGenerateCustom: () => void;
  customGenerating?: boolean;
  customActionLabel: string;
  onToggleCollapse?: () => void;
};

export function InsightPromptEditor({
  prompt,
  packKey,
  depth,
  includeEvidence,
  includeCoaching,
  includeRisk,
  activeChip,
  generating,
  collapsed,
  onPromptChange,
  onPackChange,
  onDepthChange,
  onIncludeEvidence,
  onIncludeCoaching,
  onIncludeRisk,
  onChipSelect,
  onGenerateCustom,
  customGenerating,
  customActionLabel,
  onToggleCollapse,
}: Props) {
  return (
    <section className="ins-prompt-section">
      <div className="ins-chips-scroll">
        {AI_SUGGESTION_CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`ins-suggestion-chip ${activeChip === c.id ? "active" : ""}`}
            onClick={() => onChipSelect(c.id, c.prompt)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className={`ins-prompt-card ${collapsed ? "collapsed" : ""}`}>
        <div className="ins-prompt-head">
          <span className="ins-section-label">Ask AI about this call</span>
          {onToggleCollapse && (
            <button type="button" className="ins-link-btn" onClick={onToggleCollapse}>
              {collapsed ? "Expand" : "Collapse"}
            </button>
          )}
        </div>
        {!collapsed && (
          <>
            <textarea
              className="ins-prompt-textarea"
              rows={2}
              value={prompt}
              placeholder={DEFAULT_INSIGHT_PROMPT}
              disabled={generating}
              onChange={(e) => onPromptChange(e.target.value)}
            />
            <div className="ins-prompt-controls">
              <label className="ins-prompt-field">
                <span>Insight pack</span>
                <select value={packKey} disabled={generating} onChange={(e) => onPackChange(e.target.value as InsightPackKey)}>
                  {INSIGHT_PACKS.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}</option>
                  ))}
                </select>
              </label>
              <label className="ins-prompt-field">
                <span>Analysis depth</span>
                <select value={depth} disabled={generating} onChange={(e) => onDepthChange(e.target.value as AnalysisDepth)}>
                  {ANALYSIS_DEPTHS.map((d) => (
                    <option key={d.key} value={d.key}>{d.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ins-prompt-toggles">
              <label className="ins-toggle-pill">
                <input type="checkbox" checked={includeEvidence} disabled={generating} onChange={(e) => onIncludeEvidence(e.target.checked)} />
                Evidence snippets
              </label>
              <label className="ins-toggle-pill">
                <input type="checkbox" checked={includeCoaching} disabled={generating} onChange={(e) => onIncludeCoaching(e.target.checked)} />
                Coaching actions
              </label>
              <label className="ins-toggle-pill">
                <input type="checkbox" checked={includeRisk} disabled={generating} onChange={(e) => onIncludeRisk(e.target.checked)} />
                Risk events
              </label>
            </div>
          </>
        )}
        <div className="ins-prompt-footer">
          <button
            type="button"
            className="ins-btn-primary"
            disabled={generating || customGenerating}
            onClick={onGenerateCustom}
          >
            {customGenerating ? "Generating…" : customActionLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
