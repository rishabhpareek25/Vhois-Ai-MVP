import type { ExportDataCardDef } from "../../types/export";

type Props = {
  card: ExportDataCardDef;
  selected: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onToggle: () => void;
};

export function ExportDataCard({ card, selected, disabled, disabledReason, onToggle }: Props) {
  return (
    <button
      type="button"
      className={`exp-data-card ${selected ? "selected" : ""} ${disabled ? "disabled" : ""}`}
      disabled={disabled}
      aria-pressed={selected}
      title={disabled ? disabledReason : undefined}
      onClick={onToggle}
    >
      <span className="exp-card-icon" aria-hidden>{card.icon}</span>
      <span className="exp-card-body">
        <strong>{card.title}</strong>
        <em>{disabled ? disabledReason ?? card.description : card.description}</em>
      </span>
      <span className={`exp-card-check ${selected ? "on" : ""}`} aria-hidden>{selected ? "✓" : ""}</span>
    </button>
  );
}
