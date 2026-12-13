import { DesktopRail } from "@/components/v4/DesktopRail";
import { TabBar } from "@/components/v4/TabBar";
import { MobileSwitcherSlot } from "@/components/v4/MobileSwitcherSlot";
import type { OwnedCourseOption } from "@/lib/v4/active-course";

type AppShellProps = {
  children: React.ReactNode;
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  examDate: string | null;
};

/**
 * v4 signed-in chrome (LIC-218): desktop rail + phone tab bar.
 * Does not change page logic; it only wraps.
 */
export function AppShell({
  children,
  courses,
  activeSlug,
  examDate,
}: AppShellProps) {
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
          {children}
        </div>
      </div>
      <TabBar />
    </div>
  );
}
