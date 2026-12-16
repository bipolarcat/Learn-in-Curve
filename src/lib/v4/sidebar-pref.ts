/** Device-local sidebar width. A cookie so the first paint matches the last choice. */

export const V4_SIDEBAR_COOKIE = "v4_sidebar";
export const V4_SIDEBAR_MAX_AGE = 60 * 60 * 24 * 365;

export function parseSidebarCollapsed(
  value: string | undefined | null,
): boolean {
  return value === "collapsed";
}

export function sidebarCookieValue(collapsed: boolean): string {
  return collapsed ? "collapsed" : "expanded";
}

export function writeSidebarCollapsed(collapsed: boolean): void {
  if (typeof document === "undefined") return;
  document.cookie = `${V4_SIDEBAR_COOKIE}=${sidebarCookieValue(collapsed)};path=/;max-age=${V4_SIDEBAR_MAX_AGE};samesite=lax`;
}
