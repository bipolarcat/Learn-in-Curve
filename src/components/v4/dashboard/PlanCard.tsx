"use client";

import Link from "next/link";
import { trackV4PlanItemStarted } from "@/lib/analytics/events";
import { v4BtnPrimary, v4Card, v4Muted, v4Row } from "@/lib/v4/ui";
import {
  examWeekPlanNote,
  type SlyPlanCourse,
  type SlyPlanItem,
  type SlyPlanTier,
} from "@/lib/v4/sly-plan";

export function PlanCard({
  items,
  tier,
  course,
  examWeek = false,
  dailyGoalMinutes,
  restDay,
  pacingNote = "",
  pacingMode = "middle",
}: {
  items: SlyPlanItem[];
  tier: SlyPlanTier;
  course: SlyPlanCourse;
  examWeek?: boolean;
  dailyGoalMinutes: number;
  restDay: boolean;
  pacingNote?: string;
  pacingMode?: "far" | "middle" | "exam_week";
}) {
  const note = restDay
    ? "Rest day. Your plan is here on the next study day."
    : examWeek
      ? examWeekPlanNote(course)
      : `About ${dailyGoalMinutes} minutes. One thing at a time.`;

  return (
    <section
      className={`${v4Card} min-h-[16rem]`}
      data-pacing={pacingMode}
    >
      <h2 className="font-[family-name:var(--v4-font-display)] text-xl font-extrabold text-[color:var(--v4-ink)]">
        Today
      </h2>
      <p className={`${v4Muted} mt-1`}>{note}</p>
      {!restDay && !examWeek && pacingNote ? (
        <p className={`${v4Muted} mt-1 v4-pacing-note`}>{pacingNote}</p>
      ) : null}
      {restDay ? null : (
        <ul className="mt-4 grid gap-2">
          {items.map((item) => {
            if (item.rule === "unlock") {
              return (
                <li key={item.rule}>
                  <Link href={item.href} className={`${v4BtnPrimary} w-full`}>
                    {item.title}
                  </Link>
                </li>
              );
            }
            if (item.blurred) {
              return (
                <li
                  key={`${item.rule}-blur`}
                  className="min-h-11 rounded-[var(--v4-radius-button)] bg-[color:var(--v4-ground)] px-3 py-3 blur-[6px] select-none"
                  aria-hidden
                >
                  <span className="text-sm font-semibold">{item.title}</span>
                </li>
              );
            }
            return (
              <li key={`${item.rule}-${item.loNumber ?? item.href}`}>
                <Link
                  href={item.href}
                  onClick={() =>
                    trackV4PlanItemStarted({
                      rule: item.rule,
                      lo_number: item.loNumber,
                      tier,
                    })
                  }
                  className={v4Row}
                >
                  <span className="text-sm font-semibold">{item.title}</span>
                  {item.minutes > 0 ? (
                    <span className={`${v4Muted} shrink-0 tabular-nums`}>
                      {item.minutes} min
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
