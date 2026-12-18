"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { writeSidebarCollapsed } from "@/lib/v4/sidebar-pref";
import { syncV4SlyLessonLo } from "@/lib/v4/sly-lesson-lo";
import { v4PrefetchHrefOnTabChange } from "@/lib/v4/tab-prefetch";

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

  const pathnameRef = useRef<string | null>(null);

  useEffect(() => {
    for (const item of V4_NAV_ITEMS) {
      router.prefetch(item.href);
    }
  }, [router]);

  // The tab you hard-load is already on screen, so that prefetch does not
  // fetch it. Prefetch the tab just left once the path changes. Same rule
  // for every tab. One href per change, and nothing while the tab stays put.
  useEffect(() => {
    const previous = pathnameRef.current;
    const next = pathname ?? null;
    pathnameRef.current = next;
    const href = v4PrefetchHrefOnTabChange(previous, next);
    if (href) router.prefetch(href);
  }, [pathname, router]);

  useEffect(() => {
    syncV4SlyLessonLo(pathname);
  }, [pathname]);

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
