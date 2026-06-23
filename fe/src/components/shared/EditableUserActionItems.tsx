import type { UserActionItemEdit } from "../../types/userEdits";

type Props = {
  items: UserActionItemEdit[];
  disabled?: boolean;
  onChange: (items: UserActionItemEdit[]) => void;
};

export function EditableUserActionItems({ items, disabled, onChange }: Props) {
  const update = (id: string, field: keyof UserActionItemEdit, value: string) => {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  const remove = (id: string) => onChange(items.filter((item) => item.id !== id));

  const add = () => {
    onChange([
      ...items,
      {
        id: crypto.randomUUID(),
        task: "",
        owner: "",
        deadline: null,
        priority: "medium",
        source: "user",
      },
    ]);
  };

  return (
    <div className="user-edits-block">
      {items.length > 0 && (
        <div className="user-edits-action-list">
          {items.map((item) => (
            <div key={item.id} className="user-edits-action-row">
              <span className="user-edits-badge">Your action</span>
              <input
                type="text"
                className="user-edits-input"
                value={item.task}
                disabled={disabled}
                placeholder="Action item"
                onChange={(e) => update(item.id, "task", e.target.value)}
              />
              <input
                type="text"
                className="user-edits-input narrow"
                value={item.owner ?? ""}
                disabled={disabled}
                placeholder="Owner"
                onChange={(e) => update(item.id, "owner", e.target.value)}
              />
              <input
                type="text"
                className="user-edits-input narrow"
                value={item.deadline ?? ""}
                disabled={disabled}
                placeholder="Due date"
                onChange={(e) => update(item.id, "deadline", e.target.value)}
              />
              <button
                type="button"
                className="user-edits-remove"
                disabled={disabled}
                onClick={() => remove(item.id)}
                aria-label="Remove action"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="user-edits-add" disabled={disabled} onClick={add}>
        + Add your action item
      </button>
    </div>
  );
}
