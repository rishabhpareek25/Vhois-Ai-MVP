function initialsFromEmail(email?: string): string {
  if (!email) return "V";
  const local = email.split("@")[0] ?? email;
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return local.slice(0, 2).toUpperCase();
}

function displayNameFromEmail(email?: string): string {
  if (!email) return "Guest";
  const local = email.split("@")[0] ?? email;
  return local.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

type Props = {
  collapsed: boolean;
  email?: string;
  showSignOut: boolean;
  onSignOut: () => void;
};

export function SidebarAccountBlock({ collapsed, email, showSignOut, onSignOut }: Props) {
  const initials = initialsFromEmail(email);
  const name = displayNameFromEmail(email);

  return (
    <div className="sidebar-account">
      <div className="sidebar-account-user" title={collapsed ? name : undefined}>
        <span className="sidebar-account-avatar" aria-hidden>{initials}</span>
        {!collapsed && (
          <span className="sidebar-account-meta">
            <span className="sidebar-account-name">{name}</span>
            <span className="sidebar-account-sub">Personal</span>
          </span>
        )}
        {collapsed && <span className="sidebar-tooltip" role="tooltip">{name}</span>}
      </div>
      {showSignOut && (
        <button
          type="button"
          className="sidebar-signout-btn"
          onClick={onSignOut}
          title={collapsed ? "Sign out" : undefined}
          aria-label="Sign out"
        >
          <svg className="sidebar-signout-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {!collapsed && <span>Sign out</span>}
          {collapsed && <span className="sidebar-tooltip" role="tooltip">Sign out</span>}
        </button>
      )}
    </div>
  );
}
