"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { V4StageSegments } from "@/components/v4/V4StageBar";
import {
  v4Card,
  v4H1,
  v4Interactive,
  v4Muted,
  v4Page,
} from "@/lib/v4/ui";
import { nextStageIndex } from "@/lib/v4/sly-plan";
import { v4LoHref } from "@/lib/v4/lo-href";
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";

export type CourseLoRow = {
  loNumber: number;
  title: string;
  reached: number;
  needsWork: boolean;
};

export type CourseDay = {
  day: number;
  label: string;
  rows: CourseLoRow[];
};

export function V4CourseView({
  course,
  tab,
  days,
  guide,
}: {
  course: SlyPlanCourse;
  tab: "plan" | "guide";
  days: CourseDay[];
  guide: ReactNode;
}) {
  const router = useRouter();
  const planHref = "/dashboard/course?tab=plan";
  const guideHref = "/dashboard/course?tab=guide";

  return (
    <div className={v4Page}>
      <h1 className={v4H1}>Course</h1>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link
          href={planHref}
          className={`flex min-h-11 items-center justify-center rounded-[var(--v4-radius-button)] text-sm font-semibold ${v4Interactive} ${
            tab === "plan"
              ? "bg-[color:var(--v4-sage)] text-[color:var(--v4-green)]"
              : "border border-[color:var(--v4-sage-line)]"
          }`}
          aria-current={tab === "plan" ? "page" : undefined}
        >
          Plan
        </Link>
        <Link
          href={guideHref}
          className={`flex min-h-11 items-center justify-center rounded-[var(--v4-radius-button)] text-sm font-semibold ${v4Interactive} ${
            tab === "guide"
              ? "bg-[color:var(--v4-sage)] text-[color:var(--v4-green)]"
              : "border border-[color:var(--v4-sage-line)]"
          }`}
          aria-current={tab === "guide" ? "page" : undefined}
        >
          Exam guide
        </Link>
      </div>

      {tab === "guide" ? (
        <div className="mt-5">{guide}</div>
      ) : (
        <div className="mt-5 grid gap-4">
          {days.map((day) => (
            <section key={day.day} className={v4Card}>
              <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
                {day.label}
              </h2>
              <ul className="mt-3">
                {day.rows.map((row) => {
                  const href = v4LoHref(
                    course,
                    row.loNumber,
                    nextStageIndex(row.reached),
                  );
                  return (
                    <li key={row.loNumber}>
                      <button
                        type="button"
                        className={`flex min-h-11 w-full items-center justify-between gap-3 border-b border-[color:var(--v4-sage-line)] py-2 text-left last:border-b-0 ${v4Interactive} rounded-none hover:bg-transparent`}
                        onClick={() => router.push(href)}
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">
                            {course === "pfq"
                              ? `Objective ${row.loNumber}`
                              : `LO ${row.loNumber}`}
                            {row.needsWork ? (
                              <span className="ml-2 text-xs text-[color:var(--v4-action)]">
                                Needs work
                              </span>
                            ) : null}
                          </span>
                          <span className={`${v4Muted} block truncate`}>
                            {row.title}
                          </span>
                        </span>
                        <V4StageSegments reached={row.reached} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
