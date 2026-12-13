import { V4_NAV_ITEMS } from "@/components/v4/nav-items";

/** Remember the last non-Sly v4 tab for mobile Sly close (LIC-228). */
export const V4_LAST_NAV_COOKIE = "lic_v4_last_nav";

const NON_SLY_HREFS = V4_NAV_ITEMS.filter((item) => item.id !== "sly").map(
  (item) => item.href,
);

export const V4_DEFAULT_NAV_HREF = "/dashboard";

export function isV4LastNavHref(href: string): boolean {
  return NON_SLY_HREFS.includes(href);
}

export function readV4LastNavHrefClient(): string {
  if (typeof document === "undefined") return V4_DEFAULT_NAV_HREF;
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${V4_LAST_NAV_COOKIE}=([^;]*)`),
  );
  const raw = match?.[1] ? decodeURIComponent(match[1]) : "";
  return isV4LastNavHref(raw) ? raw : V4_DEFAULT_NAV_HREF;
}

export function writeV4LastNavHrefClient(href: string): void {
  if (typeof document === "undefined" || !isV4LastNavHref(href)) return;
  const maxAge = 60 * 60 * 24 * 90;
  document.cookie = `${V4_LAST_NAV_COOKIE}=${encodeURIComponent(href)};path=/;max-age=${maxAge};samesite=lax`;
}