import { useEffect, useRef } from "react";
import { AppSidebar } from "./AppSidebar";
import type { SidebarNavDef, SidebarRoute } from "./sidebarTypes";

type Props = {
  open: boolean;
  activeRoute: SidebarRoute;
  navItems: SidebarNavDef[];
  userEmail?: string;
  showSignOut: boolean;
  onNavigate: (route: SidebarRoute) => void;
  onSignOut: () => void;
  onClose: () => void;
};

export function MobileSidebarDrawer({
  open,
  activeRoute,
  navItems,
  userEmail,
  showSignOut,
  onNavigate,
  onSignOut,
  onClose,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      panelRef.current?.querySelector<HTMLElement>("button, a")?.focus();
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="sidebar-drawer-root" role="presentation">
      <button type="button" className="sidebar-drawer-backdrop" aria-label="Close menu" onClick={onClose} />
      <div ref={panelRef} className="sidebar-drawer-panel" role="dialog" aria-modal="true" aria-label="Navigation menu">
        <AppSidebar
          collapsed={false}
          activeRoute={activeRoute}
          navItems={navItems}
          userEmail={userEmail}
          showSignOut={showSignOut}
          onNavigate={onNavigate}
          onToggleCollapse={() => {}}
          onSignOut={() => {
            onSignOut();
            onClose();
          }}
          variant="drawer"
          onNavClick={onClose}
        />
      </div>
    </div>
  );
}
