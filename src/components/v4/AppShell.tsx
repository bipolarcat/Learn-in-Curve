"use client";

import { DesktopRail } from "@/components/v4/DesktopRail";
import { TabBar } from "@/components/v4/TabBar";
import { MobileSwitcherSlot } from "@/components/v4/MobileSwitcherSlot";
import { NavPendingProvider, useNavPending } from "@/components/v4/nav-pending";
import { skeletonForHref } from "@/components/v4/V4Skeleton";
import { V4Toaster } from "@/components/v4/V4Toaster";
import type { OwnedCourseOption } from "@/lib/v4/active-course";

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

  return (
    <div
      data-v4
      className="flex min-h-dvh w-full bg-[color:var(--v4-ground)] text-[color:var(--v4-ink)]"
    >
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
