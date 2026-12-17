import {
  isExamWeekDays,
  type SlyPlanCourse,
  type SlyPlanItem,
} from "@/lib/v4/sly-plan";

export type SlyComposerChip = {
  label: string;
  href: string;
};

/**
 * Short suggestion chips from today's Sly Plan (2 to 4).
 * Blurred and unlock rows are not chips.
 */
export function slyComposerChips(
  items: SlyPlanItem[],
  opts: { course: SlyPlanCourse; daysUntilExam: number | null },
): SlyComposerChip[] {
  const chips: SlyComposerChip[] = [];
  for (const item of items) {
    if (item.blurred || item.rule === "unlock") continue;
    const label = chipLabel(item, opts);
    if (!label) continue;
    chips.push({ label, href: item.href });
    if (chips.length >= 4) break;
  }
  return chips;
}

function unit(course: SlyPlanCourse, n: number): string {
  return course === "pfq" ? `objective ${n}` : `LO ${n}`;
}

function chipLabel(
  item: SlyPlanItem,
  opts: { course: SlyPlanCourse; daysUntilExam: number | null },
): string | null {
  if (item.rule === "retries_due") {
    const n = Number.parseInt(item.title, 10);
    if (!Number.isFinite(n) || n < 1 || !/^\d/.test(item.title)) {
      return "Another go";
    }
    return n === 1 ? "Retry 1 miss" : `Retry ${n} misses`;
  }
  if (
    (item.rule === "weakest_lo" ||
      item.rule === "next_on_pace" ||
      item.rule === "start_day_1") &&
    item.loNumber != null
  ) {
    const name = unit(opts.course, item.loNumber);
    if (item.rule === "weakest_lo") {
      return opts.course === "pfq" ? `Fix ${name}` : `Fix LO ${item.loNumber}`;
    }
    if (item.rule === "start_day_1") {
      return opts.course === "pfq"
        ? `Start ${name}`
        : `Start LO ${item.loNumber}`;
    }
    return opts.course === "pfq"
      ? `Next ${name}`
      : `Next LO ${item.loNumber}`;
  }
  if (item.rule === "mock") {
    const days = opts.daysUntilExam;
    if (days == null || days < 0 || isExamWeekDays(days)) return "Sit a mock";
    return `Mock in ${days} days`;
  }
  if (item.rule === "command_words") return "Command words";
  return null;
}
