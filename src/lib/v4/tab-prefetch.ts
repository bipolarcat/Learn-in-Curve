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
 * Used only after the one-time cache clear, so the tab just left is stored
 * as a full prefetch. Null on the first load and while the learner stays
 * on the same tab.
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

/** Every tab href except the one on screen. Null current means all five. */
export function v4TabHrefsExcept(currentHref: string | null): string[] {
  return V4_NAV_ITEMS.map((item) => item.href).filter(
    (href) => href !== currentHref,
  );
}

/**
 * True when a hard load's seeded prefetch entry should be treated as full.
 * Next 15.5.20 stores that entry as kind `auto` even when `flightData` is a
 * full root render. A later `router.prefetch` sees the payload, sends
 * nothing, and leaves the kind as `auto`, so the next visit refetches.
 */
export function prefetchPayloadIsFullRoot(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const flightData = (data as { flightData?: unknown }).flightData;
  if (!Array.isArray(flightData)) return false;
  return flightData.some((part) => {
    if (!part || typeof part !== "object") return false;
    const row = part as { isRootRender?: boolean; seedData?: unknown };
    return row.isRootRender === true && row.seedData != null;
  });
}

export type V4PrefetchEntry = {
  kind: string;
  data: Promise<unknown> | unknown;
};

/**
 * Promote seeded full payloads from `auto` to `full`. Partial auto
 * prefetches (no root seed) stay `auto`. Returns how many entries changed.
 */
export async function promoteFullAutoPrefetchEntries(
  entries: Iterable<V4PrefetchEntry>,
): Promise<number> {
  const list = [...entries];
  const promoted = await Promise.all(
    list.map(async (entry) => {
      if (entry.kind !== "auto") return false;
      try {
        const data = await entry.data;
        if (entry.kind !== "auto") return false;
        if (!prefetchPayloadIsFullRoot(data)) return false;
        entry.kind = "full";
        return true;
      } catch {
        return false;
      }
    }),
  );
  return promoted.filter(Boolean).length;
}

/**
 * Fallback when the prefetch cache cannot be read. One refresh on the first
 * real tab change, never on a timed mock or while a Sly reply is streaming.
 */
export function v4ShouldRefreshPrefetchCache(input: {
  previousTab: string | null;
  nextTab: string | null;
  inTimedMock: boolean;
  slyStreaming: boolean;
  alreadyRefreshed: boolean;
}): boolean {
  if (input.alreadyRefreshed || input.inTimedMock || input.slyStreaming) {
    return false;
  }
  if (!input.previousTab || !input.nextTab) return false;
  return input.previousTab !== input.nextTab;
}

/** A resource-timing row for the refresh RSC of the page on screen. */
export function rscEntryMatchesPage(
  name: string,
  pathname: string,
  startTime: number,
  since: number,
): boolean {
  if (!(startTime >= since)) return false;
  let url: URL;
  try {
    url = new URL(name);
  } catch {
    return false;
  }
  if (url.pathname !== pathname) return false;
  return url.searchParams.has("_rsc");
}

/**
 * Resolves true when the current page's RSC response lands. The refresh
 * reducer clears the prefetch cache in that turn, so callers prefetch after.
 */
export function waitForPageRsc(
  pathname: string,
  since: number,
  timeoutMs = 8000,
): Promise<boolean> {
  if (typeof PerformanceObserver === "undefined") {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      window.clearTimeout(timer);
      resolve(ok);
    };
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (
          rscEntryMatchesPage(entry.name, pathname, entry.startTime, since)
        ) {
          finish(true);
          return;
        }
      }
    });
    observer.observe({ type: "resource", buffered: true });
    const timer = window.setTimeout(() => finish(false), timeoutMs);
  });
}
