"use client";

import { useState } from "react";
import { ExamDatePicker } from "@/components/v4/dashboard/ExamDatePicker";
import { v4BtnSecondary, v4Card, v4H1, v4Muted } from "@/lib/v4/ui";

/**
 * Exam-date-passed prompt (LIC-219). Passed / Didn't sit are not stored
 * unless a later ticket adds a field.
 */
export function ExamOutcome({ examDate }: { examDate: string | null }) {
  const [choice, setChoice] = useState<"passed" | "not_yet" | "didnt_sit" | null>(
    null,
  );

  return (
    <section className={v4Card}>
      <h2 className={v4H1}>How did it go?</h2>
      <p className={`${v4Muted} mt-2`}>
        Your exam date has passed. Pick what happened. We keep your progress
        either way.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <button
          type="button"
          className={v4BtnSecondary}
          onClick={() => setChoice("passed")}
        >
          Passed
        </button>
        <button
          type="button"
          className={v4BtnSecondary}
          onClick={() => setChoice("not_yet")}
        >
          Not yet
        </button>
        <button
          type="button"
          className={v4BtnSecondary}
          onClick={() => setChoice("didnt_sit")}
        >
          Didn&apos;t sit
        </button>
      </div>
      {choice === "not_yet" ? (
        <div className="mt-4">
          <p className={v4Muted}>Set a new exam date. Your progress stays.</p>
          <ExamDatePicker examDate={examDate} />
        </div>
      ) : null}
      {choice === "passed" ? (
        <p className={`${v4Muted} mt-4`}>
          Well done. Your course stays here if you want to look back.
        </p>
      ) : null}
      {choice === "didnt_sit" ? (
        <p className={`${v4Muted} mt-4`}>
          No problem. Come back when you are ready. Nothing was stored for this
          answer.
        </p>
      ) : null}
    </section>
  );
}
