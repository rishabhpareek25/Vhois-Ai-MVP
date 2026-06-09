import type { AppView } from "../../constants";

export type SidebarRoute = "library" | "new-audio";

export function viewToSidebarRoute(view: AppView): SidebarRoute {
  if (view === "new-audio") return "new-audio";
  return "library";
}

export type SidebarNavDef = {
  id: SidebarRoute;
  label: string;
  icon: "library" | "new";
};

export const SIDEBAR_NAV: SidebarNavDef[] = [
  { id: "library", label: "Library", icon: "library" },
  { id: "new-audio", label: "New capture", icon: "new" },
];
