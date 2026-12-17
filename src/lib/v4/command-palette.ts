import { PMQ_LO_TITLES } from "@/lib/pmq/constants";
import { PFQ_SLUG } from "@/lib/pfq/constants";
import { PFQ_OBJECTIVES } from "@/lib/pfq/outcomes";
import { v4LoHref } from "@/lib/v4/lo-href";
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";

export type V4PaletteGroup = "ask" | "tab" | "lo";

export type V4PaletteItem = {
  id: string;
  group: V4PaletteGroup;
  label: string;
  href: string;
  keywords: string;
};

const TABS: readonly V4PaletteItem[] = [
  {
    id: "tab-dashboard",
    group: "tab",
    label: "Dashboard",
    href: "/dashboard",
    keywords: "dashboard home",
  },
  {
    id: "tab-course",
    group: "tab",
    label: "Course",
    href: "/dashboard/course",
    keywords: "course plan guide",
  },
  {
    id: "tab-sly",
    group: "tab",
    label: "Sly",
    href: "/dashboard/sly",
    keywords: "sly tutor tab",
  },
  {
    id: "tab-practice",
    group: "tab",
    label: "Practice",
    href: "/dashboard/practice",
    keywords: "practice mistakes",
  },
  {
    id: "tab-pocket",
    group: "tab",
    label: "Pocket practice",
    href: "/dashboard/pocket",
    keywords: "pocket practice commute timer mistakes",
  },
  {
    id: "tab-you",
    group: "tab",
    label: "You",
    href: "/dashboard/you",
    keywords: "you profile account",
  },
];

export function v4CourseKind(slug: string | null | undefined): SlyPlanCourse {
  return slug === PFQ_SLUG ? "pfq" : "pmq";
}

export function buildV4Palette(course: SlyPlanCourse): V4PaletteItem[] {
  const ask: V4PaletteItem = {
    id: "ask-sly",
    group: "ask",
    label: "Ask Sly",
    href: "/dashboard/sly",
    keywords: "ask sly tutor chat",
  };

  const los: V4PaletteItem[] =
    course === "pfq"
      ? PFQ_OBJECTIVES.map((objective) => ({
          id: `lo-${objective.objective}`,
          group: "lo" as const,
          label: `Objective ${objective.objective}: ${objective.title}`,
          href: v4LoHref("pfq", objective.objective, 0),
          keywords: `objective ${objective.objective} ${objective.title} lo`,
        }))
      : Object.entries(PMQ_LO_TITLES)
          .map(([key, title]) => ({ n: Number(key), title }))
          .filter((row) => Number.isInteger(row.n))
          .sort((a, b) => a.n - b.n)
          .map((row) => ({
            id: `lo-${row.n}`,
            group: "lo" as const,
            label: `LO ${row.n}: ${row.title}`,
            href: v4LoHref("pmq", row.n, 0),
            keywords: `lo ${row.n} ${row.title}`,
          }));

  return [ask, ...TABS, ...los];
}

export function filterV4Palette(
  items: readonly V4PaletteItem[],
  query: string,
): V4PaletteItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((item) =>
    `${item.label} ${item.keywords}`.toLowerCase().includes(q),
  );
}
