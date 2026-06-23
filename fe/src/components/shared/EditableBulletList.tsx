import type { UserEditItem } from "../../types/userEdits";

type Props = {
  items: UserEditItem[];
  disabled?: boolean;
  placeholder?: string;
  onChange: (items: UserEditItem[]) => void;
};

export function EditableBulletList({
  items,
  disabled,
  placeholder = "Add your point…",
  onChange,
}: Props) {
  const updateItem = (id: string, text: string) => {
    onChange(items.map((item) => (item.id === id ? { ...item, text } : item)));
  };

  const removeItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const addItem = () => {
    onChange([
      ...items,
      { id: crypto.randomUUID(), text: "", createdAt: new Date().toISOString() },
    ]);
  };

  return (
    <div className="user-edits-block">
      {items.length > 0 && (
        <ul className="user-edits-list">
          {items.map((item) => (
            <li key={item.id} className="user-edits-row">
              <span className="user-edits-badge">Your note</span>
              <input
                type="text"
                className="user-edits-input"
                value={item.text}
                disabled={disabled}
                placeholder={placeholder}
                onChange={(e) => updateItem(item.id, e.target.value)}
              />
              <button
                type="button"
                className="user-edits-remove"
                disabled={disabled}
                onClick={() => removeItem(item.id)}
                aria-label="Remove point"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="user-edits-add" disabled={disabled} onClick={addItem}>
        + Add your point
      </button>
    </div>
  );
}
