"use client";

import { useState } from "react";
import { ExamDatePicker } from "@/components/v4/dashboard/ExamDatePicker";
import { v4Card, v4Muted } from "@/lib/v4/ui";
import {
  examWeekDashboardCopy,
  isExamWeekDays,
  type SlyPlanCourse,
} from "@/lib/v4/sly-plan";

function formatExamDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function ExamCard({
  course,
  examDate,
  daysUntilExam,
  sealedCount,
  totalLos,
  needWorkCount,
  losBehind,
  showDatePrompt,
}: {
  course: SlyPlanCourse;
  examDate: string | null;
  daysUntilExam: number | null;
  sealedCount: number;
  totalLos: number;
  needWorkCount: number;
  losBehind: number;
  showDatePrompt: boolean;
}) {
  const [open, setOpen] = useState(showDatePrompt && !examDate);
  const unit = course === "pfq" ? "objectives" : "LOs";
  const daysLabel =
    daysUntilExam == null
      ? "Set your exam date"
      : daysUntilExam === 1
        ? "1 day to go"
        : `${daysUntilExam} days to go`;

  return (
    <section className={v4Card}>
      <p className="font-[family-name:var(--v4-font-display)] text-3xl font-extrabold tracking-tight text-[color:var(--v4-ink)]">
        {daysLabel}
      </p>
      <button
        type="button"
        className={`${v4Muted} mt-1 text-left underline-offset-2 hover:underline`}
        onClick={() => setOpen((v) => !v)}
      >
        {examDate ? formatExamDate(examDate) : "When is your exam?"}
      </button>
      {open ? <ExamDatePicker examDate={examDate} compact /> : null}
      {isExamWeekDays(daysUntilExam) ? (
        <p className={`${v4Muted} mt-3`}>{examWeekDashboardCopy(course)}</p>
      ) : null}
      <p className="mt-4 text-sm font-medium text-[color:var(--v4-ink)]">
        {sealedCount} of {totalLos} {unit} sealed
        {needWorkCount > 0 ? ` · ${needWorkCount} need work` : ""}
      </p>
      {losBehind > 0 && daysUntilExam != null && daysUntilExam > 7 ? (
        <p className="mt-1 text-sm font-semibold text-[color:var(--v4-orange)]">
          {losBehind} {unit} behind
        </p>
      ) : null}
    </section>
  );
}
