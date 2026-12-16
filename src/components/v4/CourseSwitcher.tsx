"use client";

import * as Popover from "@radix-ui/react-popover";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Drawer } from "vaul";
import { BookOpen, Check, ChevronDown } from "lucide-react";
import { useMediaQuery } from "usehooks-ts";
import { setActiveCourse } from "@/lib/v4/active-course-actions";
import {
  courseSlugFromPathname,
  displayActiveCourseSlug,
  type OwnedCourseOption,
} from "@/lib/v4/active-course";
import { useV4PortalContainer } from "@/components/v4/v4-portal";
import { v4Focus, v4Interactive, v4Press } from "@/lib/v4/ui";

type CourseSwitcherProps = {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  /** Icon-only trigger for the collapsed sidebar. */
  density?: "full" | "compact";
};

function CourseList({
  courses,
  activeSlug,
  labelledBy,
  onPick,
  pending,
}: {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  labelledBy: string;
  onPick: (slug: string) => void;
  pending: boolean;
}) {
  const [focusIndex, setFocusIndex] = useState(() =>
    Math.max(
      0,
      courses.findIndex((c) => c.slug === activeSlug),
    ),
  );
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    refs.current[focusIndex]?.focus();
  }, [focusIndex]);

  return (
    <ul
      role="listbox"
      aria-labelledby={labelledBy}
      className="grid gap-1 p-2"
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setFocusIndex((i) => Math.min(courses.length - 1, i + 1));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setFocusIndex((i) => Math.max(0, i - 1));
        } else if (e.key === "Home") {
          e.preventDefault();
          setFocusIndex(0);
        } else if (e.key === "End") {
          e.preventDefault();
          setFocusIndex(courses.length - 1);
        }
      }}
    >
      {courses.map((course, index) => {
        const selected = course.slug === activeSlug;
        return (
          <li key={course.slug} role="option" aria-selected={selected}>
            <button
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="button"
              disabled={pending}
              className={`flex min-h-11 w-full items-center justify-between rounded-[var(--v4-radius-button)] px-3 text-left text-sm ${v4Interactive} ${
                selected
                  ? "bg-[color:var(--v4-sage)] font-semibold text-[color:var(--v4-green)]"
                  : "text-[color:var(--v4-ink)]"
              }`}
              onClick={() => onPick(course.slug)}
            >
              <span>{course.title}</span>
              {selected ? (
                <Check className="size-4" strokeWidth={2} aria-hidden />
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function CourseSwitcher({
  courses,
  activeSlug,
  density = "full",
}: CourseSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const labelledBy = useId();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [ready, setReady] = useState(false);
  const portal = useV4PortalContainer();

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (picked && picked === activeSlug) setPicked(null);
  }, [picked, activeSlug]);

  if (courses.length === 0) return null;

  const onCoursePage = Boolean(courseSlugFromPathname(pathname));
  const shownSlug =
    onCoursePage || !picked
      ? displayActiveCourseSlug(courses, activeSlug, pathname)
      : picked;
  const active =
    courses.find((c) => c.slug === shownSlug) ?? courses[0] ?? null;
  if (!active) return null;

  if (courses.length === 1) {
    if (density === "compact") {
      return (
        <p
          className="flex size-11 items-center justify-center text-[color:var(--v4-ink)]"
          aria-label={active.title}
          title={active.title}
        >
          <BookOpen className="size-5" strokeWidth={1.75} aria-hidden />
        </p>
      );
    }
    return (
      <p
        id={labelledBy}
        className="font-[family-name:var(--v4-font-display)] text-base font-extrabold text-[color:var(--v4-ink)]"
      >
        {active.title}
      </p>
    );
  }

  function pick(slug: string) {
    if (slug === active?.slug) {
      setOpen(false);
      return;
    }
    if (!onCoursePage) setPicked(slug);
    setOpen(false);
    startTransition(async () => {
      const result = await setActiveCourse(slug);
      if (!result.ok) {
        setPicked(null);
        return;
      }
      router.refresh();
    });
  }

  const trigger =
    density === "compact" ? (
      <button
        id={labelledBy}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Course: ${active.title}`}
        className={`flex size-11 items-center justify-center rounded-[var(--v4-radius-button)] text-[color:var(--v4-ink)] ${v4Press} ${v4Focus} hover:bg-[color:var(--v4-ground)]`}
      >
        <BookOpen className="size-5" strokeWidth={1.75} aria-hidden />
      </button>
    ) : (
      <button
        id={labelledBy}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--v4-radius-button)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] px-3 py-2 text-left font-[family-name:var(--v4-font-display)] text-base font-extrabold text-[color:var(--v4-ink)] ${v4Press} ${v4Focus} hover:bg-[color:var(--v4-sage-line)]`}
      >
        <span className="min-w-0 truncate">{active.title}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-[color:var(--v4-ink-secondary)] transition-transform duration-[var(--v4-motion)] ${
            open ? "rotate-180" : ""
          }`}
          strokeWidth={1.75}
          aria-hidden
        />
      </button>
    );

  if (!ready) return trigger;

  if (isDesktop) {
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        <Popover.Portal container={portal ?? undefined}>
          <Popover.Content
            align="start"
            sideOffset={6}
            side={density === "compact" ? "right" : "bottom"}
            className={`v4-menu-in z-[80] origin-top rounded-[var(--v4-radius-card)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground,#fafaf7)] shadow-[var(--v4-shadow-soft)] ${
              density === "compact"
                ? "w-64"
                : "w-[var(--radix-popover-trigger-width)]"
            }`}
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <CourseList
              courses={courses}
              activeSlug={active.slug}
              labelledBy={labelledBy}
              onPick={pick}
              pending={pending}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  return (
    <Drawer.Root open={open} onOpenChange={setOpen} container={portal}>
      <Drawer.Trigger asChild>{trigger}</Drawer.Trigger>
      <Drawer.Portal container={portal ?? undefined}>
        <Drawer.Overlay className="fixed inset-0 z-[80] bg-[color:color-mix(in_srgb,var(--v4-ink,#1e1713)_40%,transparent)]" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[81] flex flex-col rounded-t-[var(--v4-radius-card)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground,#fafaf7)] pb-[env(safe-area-inset-bottom)] shadow-[var(--v4-shadow-soft)] outline-none">
          <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-[color:var(--v4-sage-line)]" />
          <Drawer.Title className="sr-only">Choose course</Drawer.Title>
          <CourseList
            courses={courses}
            activeSlug={active.slug}
            labelledBy={labelledBy}
            onPick={pick}
            pending={pending}
          />
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
