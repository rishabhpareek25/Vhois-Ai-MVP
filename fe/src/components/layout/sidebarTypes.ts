import type { AppView } from "../../constants";

export type SidebarRoute = "library" | "new-audio" | "live-stream" | "profile";

export function viewToSidebarRoute(view: AppView): SidebarRoute {
  if (view === "new-audio") return "new-audio";
  if (view === "live-stream") return "live-stream";
  if (view === "profile") return "profile";
  return "library";
}

export type SidebarNavDef = {
  id: SidebarRoute;
  label: string;
  icon: "library" | "new" | "record";
};

export function getSidebarNav(showLiveStream: boolean): SidebarNavDef[] {
  const items: SidebarNavDef[] = [
    { id: "library", label: "Library", icon: "library" },
    { id: "new-audio", label: "New capture", icon: "new" },
  ];
  if (showLiveStream) {
    items.push({ id: "live-stream", label: "Live stream", icon: "record" });
  }
  return items;
}

/** @deprecated use getSidebarNav */
export const SIDEBAR_NAV: SidebarNavDef[] = getSidebarNav(true);
