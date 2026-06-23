import { useState, type ReactNode } from "react";
import { useAuth } from "../../auth/AuthProvider";
import type { AppView } from "../../constants";
import { useIsMobile } from "../../hooks/useIsMobile";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { BrandMark } from "../BrandMark";
import { AppSidebar } from "./AppSidebar";
import { MobileSidebarDrawer } from "./MobileSidebarDrawer";
import { useFeatureAccess } from "../../context/FeatureAccessContext";
import { getSidebarNav, viewToSidebarRoute, type SidebarRoute } from "./sidebarTypes";
import { ActiveCaptureBanner } from "../capture/ActiveCaptureBanner";
import { useCaptureSessionOptional } from "../../context/CaptureSessionContext";
import { useLiveStreamActivityOptional } from "../../context/LiveStreamActivityContext";

type Props = {
  view: AppView;
  onNavigate: (view: AppView) => void;
  children: ReactNode;
};

function routeToView(route: SidebarRoute): AppView {
  return route;
}

export function DashboardLayout({ view, onNavigate, children }: Props) {
  const mobile = useIsMobile();
  const { user, signOut, config } = useAuth();
  const [collapsed, setCollapsed] = useLocalStorage("vhois-sidebar-collapsed", false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { liveStream } = useFeatureAccess();
  const captureSession = useCaptureSessionOptional();
  const liveActivity = useLiveStreamActivityOptional();
  const navItems = getSidebarNav(liveStream.enabled);
  const activeRoute = viewToSidebarRoute(view);
  const showSignOut = Boolean(config?.enabled);

  const shellClass = [
    "app-shell",
    mobile ? "sidebar-mobile" : collapsed ? "sidebar-collapsed" : "sidebar-expanded",
  ].join(" ");

  const handleNav = (route: SidebarRoute) => {
    if (route === "library") onNavigate("library");
    else onNavigate(routeToView(route));
  };

  return (
    <div className={shellClass}>
      <div className="dash">
        {!mobile && (
          <AppSidebar
            collapsed={collapsed}
            activeRoute={activeRoute}
            navItems={navItems}
            userEmail={user?.email}
            showSignOut={showSignOut}
            onNavigate={handleNav}
            onToggleCollapse={() => setCollapsed((v) => !v)}
            onSignOut={signOut}
          />
        )}

        {mobile && (
          <>
            <header className="mobile-topbar mobile-topbar-v2">
              <button
                type="button"
                className="mobile-menu-btn"
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                </svg>
              </button>
              <a href="https://www.vhoisai.in" className="mobile-brand" target="_blank" rel="noopener noreferrer">
                <BrandMark size={26} />
                <span className="mobile-brand-name">Vhois.ai</span>
              </a>
              <div className="mobile-topbar-actions">
                {view === "detail" && (
                  <button type="button" className="mobile-topbar-action" onClick={() => onNavigate("library")}>
                    Back
                  </button>
                )}
                {showSignOut && view !== "detail" && (
                  <button type="button" className="mobile-topbar-action" onClick={signOut}>
                    Sign out
                  </button>
                )}
              </div>
            </header>
            <MobileSidebarDrawer
              open={drawerOpen}
              activeRoute={activeRoute}
              navItems={navItems}
              userEmail={user?.email}
              showSignOut={showSignOut}
              onNavigate={handleNav}
              onSignOut={signOut}
              onClose={() => setDrawerOpen(false)}
            />
          </>
        )}

        <main className={`dash-main ${mobile ? "dash-main-mobile" : ""}${mobile && view === "detail" ? " dash-main-detail" : ""}`}>
          {captureSession && liveActivity && (
            <ActiveCaptureBanner
              capture={captureSession.activity}
              liveStream={liveActivity.activity}
              onOpenCapture={captureSession.goToCapture}
              onOpenLiveStream={liveActivity.goToLiveStream}
              onStopCapture={captureSession.cancelActiveWork}
              onStopLiveStream={liveActivity.stopStreaming}
            />
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
