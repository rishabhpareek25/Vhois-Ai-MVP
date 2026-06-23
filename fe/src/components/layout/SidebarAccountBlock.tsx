import { usePreferences } from "../../context/PreferencesContext";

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

function ThemeIcon({ dark }: { dark: boolean }) {
  if (dark) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
    </svg>
  );
}

type Props = {
  collapsed: boolean;
  email?: string;
  showSignOut: boolean;
  onSignOut: () => void;
  onNavigate: () => void;
};

export function SidebarAccountBlock({ collapsed, email, showSignOut, onSignOut, onNavigate }: Props) {
  const { firstName, lastName, theme, toggleTheme } = usePreferences();

  const name = firstName ? `${firstName} ${lastName}`.trim() : displayNameFromEmail(email);
  const initials = firstName ? firstName[0].toUpperCase() : initialsFromEmail(email);
  const isDark = theme === "dark";

  return (
    <div className="sidebar-account">
      <button
        type="button"
        className="sidebar-theme-toggle"
        onClick={toggleTheme}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      >
        <ThemeIcon dark={isDark} />
        {!collapsed && <span>{isDark ? "Dark mode" : "Light mode"}</span>}
        {!collapsed && (
          <span className="sidebar-theme-pill" aria-hidden>{isDark ? "Dark" : "Light"}</span>
        )}
      </button>

      <div
        className="sidebar-account-user"
        onClick={onNavigate}
        style={{ cursor: "pointer" }}
      >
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
