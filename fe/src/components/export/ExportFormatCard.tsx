import type { ExportFormatCardDef } from "../../types/export";

type Props = {
  card: ExportFormatCardDef;
  selected: boolean;
  onSelect: () => void;
};

export function ExportFormatCard({ card, selected, onSelect }: Props) {
  return (
    <button
      type="button"
      className={`exp-format-card ${selected ? "selected" : ""}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className={`exp-format-dot ${selected ? "on" : ""}`} aria-hidden />
      <span className="exp-format-icon" aria-hidden>{card.icon}</span>
      <strong>{card.title}</strong>
      <em>{card.description}</em>
    </button>
  );
}
