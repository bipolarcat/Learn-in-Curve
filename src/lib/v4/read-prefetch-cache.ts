"use client";

import { getCurrentAppRouterState } from "next/dist/client/components/app-router-instance";
import type { V4PrefetchEntry } from "@/lib/v4/tab-prefetch";

/**
 * The live prefetch cache, or null when this bundle cannot see the router
 * singleton. Next seeds it on a production hard load only.
 */
export function readV4PrefetchCache(): Map<string, V4PrefetchEntry> | null {
  const state = getCurrentAppRouterState();
  const cache = state?.prefetchCache;
  if (!cache || typeof cache.values !== "function") return null;
  return cache;
}
