import type { UserProseNote } from "../../types/userEdits";

type Props = {
  note: UserProseNote | undefined;
  disabled?: boolean;
  placeholder?: string;
  onChange: (note: UserProseNote | undefined) => void;
};

export function EditableProseNote({
  note,
  disabled,
  placeholder = "Add your notes for this section…",
  onChange,
}: Props) {
  const value = note?.note ?? "";

  return (
    <div className="user-edits-block user-edits-prose">
      <label className="user-edits-prose-label">
        <span className="user-edits-badge">Your notes</span>
        <textarea
          className="user-edits-textarea"
          rows={3}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => {
            const trimmed = e.target.value;
            onChange(trimmed ? { note: trimmed } : undefined);
          }}
        />
      </label>
    </div>
  );
}
