type Props = {
  collapsed: boolean;
  workspaceName?: string;
  workspaceKind?: string;
};

export function SidebarWorkspaceSwitcher({
  collapsed,
  workspaceName = "Personal Playground",
  workspaceKind = "Workspace",
}: Props) {
  return (
    <div className="sidebar-workspace" title={collapsed ? workspaceName : undefined}>
      <button type="button" className="sidebar-workspace-btn" aria-label={`${workspaceKind}: ${workspaceName}`}>
        <span className="sidebar-workspace-icon" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="3" width="8" height="8" rx="1.5" />
            <rect x="13" y="3" width="8" height="8" rx="1.5" />
            <rect x="3" y="13" width="8" height="8" rx="1.5" />
            <rect x="13" y="13" width="8" height="8" rx="1.5" />
          </svg>
        </span>
        {!collapsed && (
          <span className="sidebar-workspace-text">
            <span className="sidebar-workspace-kind">{workspaceKind}</span>
            <span className="sidebar-workspace-name">{workspaceName}</span>
          </span>
        )}
        {!collapsed && (
          <svg className="sidebar-workspace-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {collapsed && <span className="sidebar-tooltip" role="tooltip">{workspaceName}</span>}
      </button>
    </div>
  );
}
