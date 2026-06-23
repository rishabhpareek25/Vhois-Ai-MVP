import { BrandMark } from "../BrandMark";
import { IconChevronLeft, IconChevronRight } from "../icons/Icons";
import { SidebarAccountBlock } from "./SidebarAccountBlock";
import { SidebarNavItem } from "./SidebarNavItem";
import { SIDEBAR_NAV, type SidebarNavDef, type SidebarRoute } from "./sidebarTypes";

type Props = {
  collapsed: boolean;
  activeRoute: SidebarRoute;
  navItems?: SidebarNavDef[];
  userEmail?: string;
  showSignOut: boolean;
  onNavigate: (route: SidebarRoute) => void;
  onToggleCollapse: () => void;
  onSignOut: () => void;
  /** Drawer mode: always expanded labels, no collapse control */
  variant?: "docked" | "drawer";
  onNavClick?: () => void;
};

export function AppSidebar({
  collapsed,
  activeRoute,
  navItems = SIDEBAR_NAV,
  userEmail,
  showSignOut,
  onNavigate,
  onToggleCollapse,
  onSignOut,
  variant = "docked",
  onNavClick,
}: Props) {
  const isDrawer = variant === "drawer";
  const showLabels = isDrawer || !collapsed;

  const handleNav = (route: SidebarRoute) => {
    onNavigate(route);
    onNavClick?.();
  };

  return (
    <aside
      className={`app-sidebar ${collapsed && !isDrawer ? "is-collapsed" : "is-expanded"} ${isDrawer ? "is-drawer" : ""}`}
      aria-label="Main navigation"
    >
      <div className="sidebar-glow" aria-hidden />

      <div className="sidebar-brand">
        <a
          href="https://www.vhoisai.in"
          className="sidebar-brand-link"
          target="_blank"
          rel="noopener noreferrer"
          title="Vhois.ai"
        >
          <span className="sidebar-brand-icon-wrap">
            <BrandMark size={showLabels ? 32 : 24} className="sidebar-brand-mark" />
          </span>
          {showLabels && (
            <span className="sidebar-brand-text">
              <span className="sidebar-brand-name">Vhois.ai</span>
              <span className="sidebar-brand-tag">Playground</span>
            </span>
          )}
        </a>
        {!isDrawer && !collapsed && (
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <IconChevronLeft size={14} />
          </button>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {!showLabels && <span className="sidebar-section-label sr-only">Navigation</span>}
        {showLabels && <span className="sidebar-section-label">Navigation</span>}
        {navItems.map((item) => (
          <SidebarNavItem
            key={item.id}
            item={item}
            active={activeRoute === item.id}
            collapsed={!showLabels}
            onClick={() => handleNav(item.id)}
          />
        ))}
      </nav>

      <div className="sidebar-spacer" />

      <div className="sidebar-footer">
        {!isDrawer && collapsed && (
          <button
            type="button"
            className="sidebar-expand-control"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <IconChevronRight size={14} />
          </button>
        )}

        <SidebarAccountBlock
          collapsed={!showLabels}
          email={userEmail}
          showSignOut={showSignOut}
          onSignOut={onSignOut}
          onNavigate={() => handleNav("profile")}
        />
      </div>
    </aside>
  );
}
