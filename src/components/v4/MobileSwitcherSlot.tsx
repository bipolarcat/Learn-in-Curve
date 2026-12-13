"use client";

import { usePathname } from "next/navigation";
import { CourseSwitcher } from "@/components/v4/CourseSwitcher";
import type { OwnedCourseOption } from "@/lib/v4/active-course";

/** Phone-only course switcher on Dashboard and Course (LIC-218). */
export function MobileSwitcherSlot({
  courses,
  activeSlug,
}: {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
}) {
  const pathname = usePathname();
  const show =
    pathname === "/dashboard" ||
    pathname === "/dashboard/" ||
    pathname.startsWith("/dashboard/course");

  if (!show) return null;

  return (
    <div className="border-b border-[color:var(--v4-sage-line)] px-4 py-3 md:hidden">
      <CourseSwitcher courses={courses} activeSlug={activeSlug} />
    </div>
  );
}
