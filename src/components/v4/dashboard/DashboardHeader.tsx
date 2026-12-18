"use client";

import Link from "next/link";
import { AvatarImage } from "@/components/AvatarImage";
import { Logo } from "@/components/Logo";
import { DashboardInboxBell } from "@/components/DashboardInboxBell";
import { CourseSwitcher } from "@/components/v4/CourseSwitcher";
import type { OwnedCourseOption } from "@/lib/v4/active-course";
import type { AvatarId } from "@/lib/avatars";
import { v4Focus, v4Press } from "@/lib/v4/ui";

function todayLabel(): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export function DashboardHeader({
  courses,
  activeSlug,
  seenAt,
  avatarId,
}: {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  seenAt: string | null;
  avatarId: AvatarId;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <Link
          href="/"
          className={`mb-2 inline-flex min-h-11 items-center gap-2 text-[color:var(--v4-ink)] no-underline md:hidden ${v4Press} ${v4Focus}`}
        >
          <Logo size={28} alt="" />
          <span className="font-[family-name:var(--v4-font-wordmark)] text-lg font-semibold">
            Learn in Curve
          </span>
        </Link>
        <p className="text-xs font-semibold text-[color:var(--v4-ink-secondary)]">
          {todayLabel()}
        </p>
        <div className="mt-2 md:hidden">
          <CourseSwitcher courses={courses} activeSlug={activeSlug} />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <DashboardInboxBell seenAt={seenAt} />
        <Link
          href="/dashboard/you"
          className={`flex size-11 items-center justify-center overflow-hidden rounded-full border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] md:hidden ${v4Press} ${v4Focus}`}
          aria-label="You"
        >
          <AvatarImage avatarId={avatarId} size={44} />
        </Link>
      </div>
    </header>
  );
}
