/** Browser event to force-refresh admin sidebar action badges. */
export const ADMIN_NAV_BADGES_EVENT = "admin-nav-badges-refresh";

export function refreshAdminNavBadges() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ADMIN_NAV_BADGES_EVENT));
}
