"use client";

import Link from "next/link";
import { PanelLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { AvatarImage } from "@/components/AvatarImage";
import { CourseSwitcher } from "@/components/v4/CourseSwitcher";
import { V4_NAV_ITEMS } from "@/components/v4/nav-items";
import { V4NavLink } from "@/components/v4/V4NavLink";
import type { OwnedCourseOption } from "@/lib/v4/active-course";
import type { V4ShellLearner } from "@/lib/v4/shell-data";
import { v4Focus, v4Press } from "@/lib/v4/ui";

type DesktopRailProps = {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  collapsed: boolean;
  onToggle: () => void;
  learner: V4ShellLearner;
};

export function DesktopRail({
  courses,
  activeSlug,
  collapsed,
  onToggle,
  learner,
}: DesktopRailProps) {
  return (
    <aside
      id="v4-sidebar"
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] py-4 md:flex ${
        collapsed ? "w-[68px] px-2" : "w-[260px] px-3"
      }`}
      aria-label="App navigation"
    >
      <div
        className={`flex items-center gap-2 ${collapsed ? "flex-col" : "justify-between"}`}
      >
        <Link
          href="/"
          aria-label="Learn in Curve"
          className={`font-[family-name:var(--v4-font-wordmark)] font-semibold italic tracking-tight text-[color:var(--v4-ink)] ${v4Press} ${v4Focus} rounded-[var(--v4-radius-button)] ${
            collapsed
              ? "flex size-11 items-center justify-center text-lg"
              : "flex min-w-0 items-center gap-2 truncate px-2 text-xl"
          }`}
        >
          <Logo size={28} alt="" />
          {collapsed ? null : <span className="truncate">Learn in Curve</span>}
        </Link>
        <button
          type="button"
          className={`flex size-11 shrink-0 items-center justify-center rounded-[var(--v4-radius-button)] text-[color:var(--v4-ink-secondary)] hover:bg-[color:color-mix(in_srgb,var(--v4-ground)_70%,transparent)] hover:text-[color:var(--v4-ink)] ${v4Press} ${v4Focus}`}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          aria-controls="v4-sidebar"
          aria-keyshortcuts="Control+B Meta+B"
          onClick={onToggle}
        >
          <PanelLeft className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      </div>

      <div className={`mt-4 ${collapsed ? "flex justify-center" : ""}`}>
        <CourseSwitcher
          courses={courses}
          activeSlug={activeSlug}
          density={collapsed ? "compact" : "full"}
        />
      </div>

      <nav
        className={`mt-4 flex flex-col gap-1 ${collapsed ? "items-center" : ""}`}
        aria-label="App"
      >
        {V4_NAV_ITEMS.map((item) => (
          <V4NavLink
            key={item.id}
            item={item}
            variant="rail"
            iconOnly={collapsed}
          />
        ))}
      </nav>

      {learner.slyUnlocked && !collapsed ? (
        <section className="mt-6 min-h-16 flex-1" aria-label="Recent with Sly">
          <h2 className="px-3 text-xs font-semibold text-[color:var(--v4-ink-secondary)]">
            Recent with Sly
          </h2>
        </section>
      ) : (
        <div className="flex-1" />
      )}

      <Link
        href="/dashboard/you"
        className={`mt-3 flex min-h-11 items-center rounded-[var(--v4-radius-button)] hover:bg-[color:color-mix(in_srgb,var(--v4-ground)_70%,transparent)] ${v4Press} ${v4Focus} ${
          collapsed ? "justify-center" : "gap-2.5 px-2"
        }`}
        aria-label={collapsed ? learner.name : undefined}
      >
        <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)]">
          <AvatarImage avatarId={learner.avatarId} size={32} />
        </span>
        {collapsed ? null : (
          <span className="min-w-0 truncate text-sm font-semibold text-[color:var(--v4-ink)]">
            {learner.name}
          </span>
        )}
      </Link>
    </aside>
  );
}
