"use client";

import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DesktopRail } from "@/components/v4/DesktopRail";
import { TabBar } from "@/components/v4/TabBar";
import { MobileSwitcherSlot } from "@/components/v4/MobileSwitcherSlot";
import { NavPendingProvider, useNavPending } from "@/components/v4/nav-pending";
import { V4_NAV_ITEMS } from "@/components/v4/nav-items";
import { useV4Flags } from "@/components/v4/V4FlagContext";
import { V4CommandPalette } from "@/components/v4/V4CommandPalette";
import { V4PortalTarget } from "@/components/v4/v4-portal";
import { skeletonForHref } from "@/components/v4/V4Skeleton";
import { V4Toaster } from "@/components/v4/V4Toaster";
import { PwaInstallProvider } from "@/components/v4/pwa/PwaInstallProvider";
import {
  ACTIVE_COURSE_COOKIE,
  ACTIVE_COURSE_COOKIE_MAX_AGE,
  courseSlugFromPathname,
  type OwnedCourseOption,
} from "@/lib/v4/active-course";
import type { V4ShellLearner } from "@/lib/v4/shell-data";
import { readV4PrefetchCache } from "@/lib/v4/read-prefetch-cache";
import { writeSidebarCollapsed } from "@/lib/v4/sidebar-pref";
import {
  isSlyReplyStreaming,
  subscribeSlyReplyStream,
} from "@/lib/v4/sly-reply-stream";
import {
  promoteFullAutoPrefetchEntries,
  v4NavHrefForPathname,
  v4PrefetchHrefOnTabChange,
  v4ShouldRefreshPrefetchCache,
  v4TabHrefsExcept,
  waitForPageRsc,
} from "@/lib/v4/tab-prefetch";

type AppShellProps = {
  children: React.ReactNode;
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  sidebarCollapsed: boolean;
  learner: V4ShellLearner;
};

function ShellBody({
  children,
  courses,
  activeSlug,
  sidebarCollapsed,
  learner,
}: AppShellProps) {
  const { pendingHref } = useNavPending();
  const { v4Mock } = useV4Flags();
  const pathname = usePathname();
  const router = useRouter();
  const inTimedMock = /\/mock(\/|$)/.test(pathname ?? "");
  /** Full-screen timed mock when Phase 3 skin is on (LIC-224). */
  const focusMock = v4Mock && inTimedMock;
  const [collapsed, setCollapsed] = useState(sidebarCollapsed);
  const collapsedRef = useRef(collapsed);
  collapsedRef.current = collapsed;

  useEffect(() => {
    setCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  const pathRef = useRef<string | null>(null);
  const lastTabRef = useRef<string | null>(null);
  const promotedRef = useRef(false);
  const refreshStartedRef = useRef(false);
  const refreshedRef = useRef(false);
  const [streamEpoch, setStreamEpoch] = useState(0);

  useEffect(() => {
    return subscribeSlyReplyStream(() => {
      if (!promotedRef.current && !refreshedRef.current) {
        setStreamEpoch((epoch) => epoch + 1);
      }
    });
  }, []);

  // Next 15.5.20 seeds a hard load as prefetch kind `auto` even when the
  // payload is a full root render. `router.prefetch` then sends nothing, and
  // every return refetches. Promote that entry to `full` once. If this bundle
  // cannot see the cache, clear it with one refresh on the first safe tab
  // change, then prefetch the other tabs. Never on a timed mock or while a
  // Sly reply is streaming. Do not set experimental.staleTimes.
  useEffect(() => {
    if (inTimedMock || isSlyReplyStreaming()) return;

    if (!promotedRef.current) {
      const cache = readV4PrefetchCache();
      if (cache) {
        promotedRef.current = true;
        void promoteFullAutoPrefetchEntries(cache.values()).finally(() => {
          for (const item of V4_NAV_ITEMS) {
            router.prefetch(item.href);
          }
        });
        return;
      }
    } else {
      return;
    }

    const previousPath = pathRef.current;
    const previousTab = lastTabRef.current;
    const nextPath = pathname ?? null;
    const nextTab = v4NavHrefForPathname(nextPath);
    pathRef.current = nextPath;
    if (nextTab) lastTabRef.current = nextTab;

    if (
      !refreshStartedRef.current &&
      v4ShouldRefreshPrefetchCache({
        previousTab,
        nextTab,
        inTimedMock: false,
        slyStreaming: false,
        alreadyRefreshed: false,
      })
    ) {
      refreshStartedRef.current = true;
      const since = performance.now();
      const currentPath = window.location.pathname;
      const pending = waitForPageRsc(currentPath, since);
      startTransition(() => {
        router.refresh();
      });
      void pending.then(() => {
        refreshedRef.current = true;
        const current = v4NavHrefForPathname(window.location.pathname);
        for (const href of v4TabHrefsExcept(current)) {
          router.prefetch(href);
        }
      });
      return;
    }

    if (refreshedRef.current) {
      const href = v4PrefetchHrefOnTabChange(previousPath, nextPath);
      if (href) router.prefetch(href);
    }
  }, [pathname, router, inTimedMock, streamEpoch]);

  const toggleSidebar = useCallback(() => {
    const next = !collapsedRef.current;
    collapsedRef.current = next;
    setCollapsed(next);
    writeSidebarCollapsed(next);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (focusMock) return;
      if (event.altKey || event.shiftKey || event.repeat) return;
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== "b") return;
      const target = event.target;
      if (target instanceof HTMLElement && target.isContentEditable) {
        return;
      }
      event.preventDefault();
      toggleSidebar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMock, toggleSidebar]);

  useEffect(() => {
    const slug = courseSlugFromPathname(pathname);
    if (!slug) return;
    document.cookie = `${ACTIVE_COURSE_COOKIE}=${encodeURIComponent(slug)};path=/;max-age=${ACTIVE_COURSE_COOKIE_MAX_AGE};samesite=lax`;
  }, [pathname]);

  return (
    <div
      data-v4
      className="flex min-h-dvh w-full bg-[color:var(--v4-ground)] text-[color:var(--v4-ink)]"
    >
      <V4PortalTarget>
        {focusMock ? null : (
          <DesktopRail
            courses={courses}
            activeSlug={activeSlug}
            collapsed={collapsed}
            onToggle={toggleSidebar}
            learner={learner}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {focusMock ? null : (
            <MobileSwitcherSlot courses={courses} activeSlug={activeSlug} />
          )}
          <div
            className={
              focusMock
                ? "min-w-0 flex-1"
                : "min-w-0 flex-1 pb-[calc(var(--v4-tab-bar-clearance)+env(safe-area-inset-bottom))] md:pb-0"
            }
          >
            {pendingHref ? (
              skeletonForHref(pendingHref)
            ) : (
              <div className="v4-page-in">{children}</div>
            )}
          </div>
        </div>
        {focusMock ? null : <TabBar />}
        {focusMock ? null : <V4Toaster />}
        {focusMock ? null : <V4CommandPalette activeSlug={activeSlug} />}
      </V4PortalTarget>
    </div>
  );
}

/**
 * v4 signed-in chrome. Persistent across dashboard and course routes
 * when mounted from the root layout (LIC-230).
 */
export function AppShell(props: AppShellProps) {
  return (
    <PwaInstallProvider>
      <NavPendingProvider>
        <ShellBody {...props} />
      </NavPendingProvider>
    </PwaInstallProvider>
  );
}
