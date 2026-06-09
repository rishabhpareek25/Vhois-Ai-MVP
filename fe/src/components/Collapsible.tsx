import { useState, type ReactNode } from "react";

type Props = { title: string; children: ReactNode; defaultOpen?: boolean };

export function Collapsible({ title, children, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`collapse-block ${open ? "open" : ""}`}>
      <button type="button" className="collapse-head" onClick={() => setOpen((v) => !v)}>
        <span>{title}</span>
        <span className="collapse-chevron" aria-hidden>{open ? "−" : "+"}</span>
      </button>
      {open && <div className="collapse-body">{children}</div>}
    </div>
  );
}
