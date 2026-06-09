import type { GeneratedActionItem } from "../../types/minutes";

function dueDateClass(due?: string): string {
  if (!due) return "";
  const d = new Date(due);
  if (Number.isNaN(d.getTime())) return "due-neutral";
  const now = new Date();
  if (d < now) return "due-overdue";
  const days = (d.getTime() - now.getTime()) / 86400000;
  if (days <= 7) return "due-soon";
  return "due-safe";
}

type Props = {
  items: GeneratedActionItem[];
  mobile?: boolean;
};

export function ActionItemsTable({ items, mobile }: Props) {
  if (!items.length) {
    return <p className="mom-section-empty">No action items extracted.</p>;
  }

  if (mobile) {
    return (
      <div className="mom-action-cards">
        {items.map((a) => (
          <article key={a.id} className="mom-action-card">
            <p className="mom-action-card-text">□ {a.text}</p>
            <div className="mom-action-card-meta">
              {a.owner && <span>Owner: {a.owner}</span>}
              {a.dueDate && <span className={dueDateClass(a.dueDate)}>Due: {a.dueDate}</span>}
            </div>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="mom-action-table-wrap">
      <table className="mom-action-table">
        <thead>
          <tr>
            <th aria-label="Status" />
            <th>Action Item</th>
            <th>Owner</th>
            <th>Due Date</th>
          </tr>
        </thead>
        <tbody>
          {items.map((a) => (
            <tr key={a.id}>
              <td><span className="mom-action-check" aria-hidden>□</span></td>
              <td>{a.text}</td>
              <td>{a.owner ?? "—"}</td>
              <td><span className={dueDateClass(a.dueDate)}>{a.dueDate ?? "—"}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
