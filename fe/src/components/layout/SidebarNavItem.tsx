import type { SidebarNavDef } from "./sidebarTypes";

function NavIcon({ type }: { type: SidebarNavDef["icon"] }) {
  if (type === "library") {
    return (
      <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
        <path d="M4 7h16M4 12h10M4 17h14" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === "record") {
    return (
      <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
        <circle cx="12" cy="12" r="6" stroke="currentColor" fill="none" />
        <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

type Props = {
  item: SidebarNavDef;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
};

export function SidebarNavItem({ item, active, collapsed, onClick }: Props) {
  return (
    <button
      type="button"
      className={`sidebar-nav-item ${active ? "active" : ""} ${item.icon === "new" ? "is-accent" : ""}`}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
    >
      <span className="sidebar-nav-indicator" aria-hidden />
      <span className="sidebar-nav-icon-wrap">
        <NavIcon type={item.icon} />
      </span>
      {!collapsed && <span className="sidebar-nav-label">{item.label}</span>}
      {collapsed && <span className="sidebar-tooltip" role="tooltip">{item.label}</span>}
    </button>
  );
}
