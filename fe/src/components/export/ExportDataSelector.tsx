import type { ExportCatalogEntry } from "../../utils/exportCatalog";
import type { ExportDataKey } from "../../types/export";
import { ExportDataCard } from "./ExportDataCard";

type Props = {
  catalog: ExportCatalogEntry[];
  selected: ExportDataKey[];
  onToggle: (key: ExportDataKey) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
};

export function ExportDataSelector({ catalog, selected, onToggle, onSelectAll, onClearAll }: Props) {
  const availableKeys = catalog.filter((c) => c.available).map((c) => c.key);
  const allSelected = availableKeys.length > 0 && availableKeys.every((k) => selected.includes(k));

  if (!catalog.length) {
    return (
      <section className="exp-section">
        <h3 className="exp-section-title"><span className="exp-step">1</span> Choose data to export</h3>
        <p className="exp-empty-hint">Generate a transcript, minutes, or insights to unlock export sections.</p>
      </section>
    );
  }

  const core = catalog.filter((c) => c.group === "core");
  const mom = catalog.filter((c) => c.group === "mom");
  const insights = catalog.filter((c) => c.group === "insights");

  const renderGroup = (label: string, items: ExportCatalogEntry[]) => {
    if (!items.length) return null;
    return (
      <div className="exp-data-group">
        <span className="exp-data-group-label">{label}</span>
        <div className="exp-data-grid">
          {items.map((card) => (
            <ExportDataCard
              key={card.key}
              card={card}
              selected={selected.includes(card.key)}
              disabled={!card.available}
              disabledReason={card.reason}
              onToggle={() => onToggle(card.key)}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="exp-section">
      <div className="exp-section-head">
        <h3 className="exp-section-title"><span className="exp-step">1</span> Choose data to export</h3>
        <button type="button" className="exp-link-btn" onClick={allSelected ? onClearAll : onSelectAll}>
          {allSelected ? "Clear all" : "Select all"}
        </button>
      </div>
      {renderGroup("Recording", core)}
      {renderGroup("Minutes & MOM", mom)}
      {renderGroup("Call Intelligence", insights)}
    </section>
  );
}
