"use client";

import Link from "next/link";
import { CourseSwitcher } from "@/components/v4/CourseSwitcher";
import { V4_NAV_ITEMS } from "@/components/v4/nav-items";
import { V4NavLink } from "@/components/v4/V4NavLink";
import type { OwnedCourseOption } from "@/lib/v4/active-course";
import { daysUntilExamDate } from "@/lib/v4/flags";
import { v4Focus, v4Press } from "@/lib/v4/ui";

type DesktopRailProps = {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  examDate: string | null;
};

export function DesktopRail({
  courses,
  activeSlug,
  examDate,
}: DesktopRailProps) {
  const days = daysUntilExamDate(examDate);
  const showCountdown = days != null && days >= 0;

  return (
    <aside
      className="sticky top-0 hidden h-dvh w-[220px] shrink-0 flex-col border-r border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] px-4 py-5 md:flex"
      aria-label="App navigation"
    >
      <Link
        href="/"
        className={`mb-6 font-[family-name:var(--v4-font-wordmark)] text-xl font-semibold italic tracking-tight text-[color:var(--v4-ink)] ${v4Press} ${v4Focus} rounded-[var(--v4-radius-button)]`}
      >
        Learn in Curve
      </Link>

      <div className="mb-5">
        <CourseSwitcher courses={courses} activeSlug={activeSlug} />
      </div>

      <nav className="flex flex-1 flex-col gap-1" aria-label="App">
        {V4_NAV_ITEMS.map((item) => (
          <V4NavLink key={item.id} item={item} variant="rail" />
        ))}
      </nav>

      {showCountdown ? (
        <p className="mt-4 text-xs font-medium text-[color:var(--v4-ink-secondary)]">
          {activeSlug?.startsWith("pfq") ? "PFQ" : "PMQ"} exam in{" "}
          <span className="font-[family-name:var(--v4-font-display)] text-sm font-extrabold text-[color:var(--v4-ink)]">
            {days}
          </span>{" "}
          {days === 1 ? "day" : "days"}
        </p>
      ) : null}
    </aside>
  );
}
