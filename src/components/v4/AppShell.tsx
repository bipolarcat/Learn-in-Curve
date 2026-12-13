"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { DesktopRail } from "@/components/v4/DesktopRail";
import { TabBar } from "@/components/v4/TabBar";
import { MobileSwitcherSlot } from "@/components/v4/MobileSwitcherSlot";
import { NavPendingProvider, useNavPending } from "@/components/v4/nav-pending";
import { V4PortalTarget } from "@/components/v4/v4-portal";
import { skeletonForHref } from "@/components/v4/V4Skeleton";
import { V4Toaster } from "@/components/v4/V4Toaster";
import {
  ACTIVE_COURSE_COOKIE,
  ACTIVE_COURSE_COOKIE_MAX_AGE,
  courseSlugFromPathname,
  type OwnedCourseOption,
} from "@/lib/v4/active-course";

type AppShellProps = {
  children: React.ReactNode;
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  examDate: string | null;
};

function ShellBody({
  children,
  courses,
  activeSlug,
  examDate,
}: AppShellProps) {
  const { pendingHref } = useNavPending();

  const pathname = usePathname();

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
        <DesktopRail
          courses={courses}
          activeSlug={activeSlug}
          examDate={examDate}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileSwitcherSlot courses={courses} activeSlug={activeSlug} />
          <div className="min-w-0 flex-1 pb-[calc(var(--v4-tab-bar-clearance)+env(safe-area-inset-bottom))] md:pb-0">
            {pendingHref ? (
              skeletonForHref(pendingHref)
            ) : (
              <div className="v4-page-in">{children}</div>
            )}
          </div>
        </div>
        <TabBar />
        <V4Toaster />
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
    <NavPendingProvider>
      <ShellBody {...props} />
    </NavPendingProvider>
  );
}
