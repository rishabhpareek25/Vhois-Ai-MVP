type Sheet = "templates" | "format" | "history" | "export" | null;

type Props = {
  onTemplates: () => void;
  onFormat: () => void;
  onHistory: () => void;
  onExport: () => void;
};

export function MobileMinutesActions({ onTemplates, onFormat, onHistory, onExport }: Props) {
  return (
    <nav className="mom-mobile-bar" aria-label="Minutes actions">
      <button type="button" onClick={onTemplates}>Templates</button>
      <button type="button" onClick={onFormat}>Format</button>
      <button type="button" onClick={onHistory}>History</button>
      <button type="button" onClick={onExport}>Export</button>
    </nav>
  );
}

export type { Sheet as MobileMinutesSheet };
