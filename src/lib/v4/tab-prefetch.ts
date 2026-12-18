import { isV4NavActive, V4_NAV_ITEMS } from "@/components/v4/nav-items";

/** Tab-bar href for a shell path, or null when the path is not one of the five tabs. */
export function v4NavHrefForPathname(
  pathname: string | null | undefined,
): string | null {
  if (!pathname) return null;
  for (const item of V4_NAV_ITEMS) {
    if (isV4NavActive(pathname, item.id)) return item.href;
  }
  return null;
}

/**
 * Href to prefetch after the learner leaves a tab.
 * The page you hard-load is never prefetched on mount, and a normal click
 * does not keep a dynamic tab. Prefetch that tab once the path changes.
 * Null on the first load and while the learner stays on the same tab,
 * so a change adds at most one prefetch.
 */
export function v4PrefetchHrefOnTabChange(
  previousPath: string | null | undefined,
  nextPath: string | null | undefined,
): string | null {
  const previous = v4NavHrefForPathname(previousPath);
  const next = v4NavHrefForPathname(nextPath);
  if (!previous || !next || previous === next) return null;
  return previous;
}
