import { MINUTES_TEMPLATES } from "../../utils/minutesTemplates";
import type { MinutesTemplateKey } from "../../types/minutes";

type Props = {
  selected: MinutesTemplateKey;
  onSelect: (key: MinutesTemplateKey) => void;
  onViewAll?: () => void;
};

export function QuickTemplateChips({ selected, onSelect, onViewAll }: Props) {
  return (
    <section className="mom-templates-row">
      <div className="mom-templates-row-head">
        <span className="mom-section-label">Quick Templates</span>
        {onViewAll && (
          <button type="button" className="mom-link-btn" onClick={onViewAll}>
            View all templates →
          </button>
        )}
      </div>
      <div className="mom-template-chips-scroll">
        {MINUTES_TEMPLATES.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`mom-template-chip ${selected === t.key ? "active" : ""}`}
            title={t.description}
            onClick={() => onSelect(t.key)}
          >
            <span className="mom-template-chip-icon" aria-hidden>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>
    </section>
  );
}
