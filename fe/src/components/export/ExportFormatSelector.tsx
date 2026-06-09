import { EXPORT_FORMAT_CARDS, type ExportFormatKey } from "../../types/export";
import { ExportFormatCard } from "./ExportFormatCard";

type Props = {
  selected: ExportFormatKey;
  onSelect: (key: ExportFormatKey) => void;
};

export function ExportFormatSelector({ selected, onSelect }: Props) {
  return (
    <section className="exp-section">
      <h3 className="exp-section-title"><span className="exp-step">2</span> Choose format</h3>
      <div className="exp-format-grid">
        {EXPORT_FORMAT_CARDS.map((card) => (
          <ExportFormatCard key={card.key} card={card} selected={selected === card.key} onSelect={() => onSelect(card.key)} />
        ))}
      </div>
    </section>
  );
}
