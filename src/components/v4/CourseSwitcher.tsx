"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setActiveCourse } from "@/lib/v4/active-course-actions";
import type { OwnedCourseOption } from "@/lib/v4/active-course";

type CourseSwitcherProps = {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
};

export function CourseSwitcher({ courses, activeSlug }: CourseSwitcherProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  if (courses.length === 0) return null;

  const active =
    courses.find((c) => c.slug === activeSlug) ?? courses[0] ?? null;
  if (!active) return null;

  if (courses.length === 1) {
    return (
      <p className="font-[family-name:var(--v4-font-display)] text-base font-extrabold text-[color:var(--v4-ink)]">
        {active.title}
      </p>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--v4-radius-button)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] px-3 py-2 text-left font-[family-name:var(--v4-font-display)] text-base font-extrabold text-[color:var(--v4-ink)] transition-colors duration-[var(--v4-motion)] hover:bg-[color:var(--v4-sage-line)]"
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{active.title}</span>
        <span aria-hidden className="text-[color:var(--v4-ink-secondary)]">
          ▾
        </span>
      </button>
      {open ? (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1 overflow-hidden rounded-[var(--v4-radius-card)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] shadow-[var(--v4-shadow-soft)]"
        >
          {courses.map((course) => {
            const selected = course.slug === active.slug;
            return (
              <li key={course.slug} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={`flex min-h-11 w-full items-center px-3 py-2 text-left text-sm ${
                    selected
                      ? "bg-[color:var(--v4-sage)] font-semibold text-[color:var(--v4-green)]"
                      : "text-[color:var(--v4-ink)] hover:bg-[color:var(--v4-sage)]"
                  }`}
                  onClick={() => {
                    setOpen(false);
                    if (selected) return;
                    startTransition(async () => {
                      await setActiveCourse(course.slug);
                      router.refresh();
                    });
                  }}
                >
                  {course.title}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
