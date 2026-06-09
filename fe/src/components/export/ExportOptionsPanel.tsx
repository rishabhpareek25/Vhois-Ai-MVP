import { EXPORT_OPTION_DEFS, type ExportFormatKey, type ExportOptions } from "../../types/export";

type Props = {
  options: ExportOptions;
  format: ExportFormatKey;
  hasInsights: boolean;
  onChange: (patch: Partial<ExportOptions>) => void;
};

export function ExportOptionsPanel({ options, format, hasInsights, onChange }: Props) {
  const visible = EXPORT_OPTION_DEFS.filter((opt) => {
    if (opt.formats && !opt.formats.includes(format)) return false;
    if (opt.requiresData?.length && !hasInsights) return false;
    return true;
  });

  return (
    <section className="exp-section">
      <h3 className="exp-section-title"><span className="exp-step">3</span> Export options</h3>
      <div className="exp-options-list">
        {visible.map((opt) => (
          <label key={opt.key} className="exp-option-row">
            <input
              type="checkbox"
              checked={options[opt.key]}
              onChange={(e) => onChange({ [opt.key]: e.target.checked })}
            />
            <span className="exp-option-copy">
              <strong>{opt.label}</strong>
              <em>{opt.description}</em>
            </span>
          </label>
        ))}
      </div>
    </section>
  );
}
