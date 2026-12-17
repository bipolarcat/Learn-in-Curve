"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveStudySettings } from "@/lib/v4/study-settings-actions";
import {
  V4_DAILY_GOAL_OPTIONS,
  type V4DailyGoalMinutes,
} from "@/lib/v4/study-settings";
import { v4BtnSecondary, v4Muted } from "@/lib/v4/ui";
import { v4Toast } from "@/lib/v4/toast";

const DAY_BUTTONS: { day: number; short: string; label: string }[] = [
  { day: 1, short: "Mon", label: "Monday" },
  { day: 2, short: "Tue", label: "Tuesday" },
  { day: 3, short: "Wed", label: "Wednesday" },
  { day: 4, short: "Thu", label: "Thursday" },
  { day: 5, short: "Fri", label: "Friday" },
  { day: 6, short: "Sat", label: "Saturday" },
  { day: 0, short: "Sun", label: "Sunday" },
];

export function StudySettings({
  dailyGoalMinutes,
  studyDays,
}: {
  dailyGoalMinutes: V4DailyGoalMinutes;
  studyDays: number[];
}) {
  const router = useRouter();
  const [goal, setGoal] = useState(dailyGoalMinutes);
  const [days, setDays] = useState(studyDays);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const daysKey = studyDays.join(",");

  useEffect(() => {
    setGoal(dailyGoalMinutes);
  }, [dailyGoalMinutes]);

  useEffect(() => {
    setDays(studyDays);
  }, [daysKey, studyDays]);

  function persist(next: {
    dailyGoalMinutes: V4DailyGoalMinutes;
    studyDays: number[];
  }) {
    const prevGoal = goal;
    const prevDays = days;
    setGoal(next.dailyGoalMinutes);
    setDays(next.studyDays);
    setError(null);
    start(async () => {
      const result = await saveStudySettings(next);
      if (!result.ok) {
        setGoal(prevGoal);
        setDays(prevDays);
        setError(result.error);
        return;
      }
      v4Toast("Study settings saved");
      router.refresh();
    });
  }

  function pickGoal(next: V4DailyGoalMinutes) {
    if (pending || next === goal) return;
    persist({ dailyGoalMinutes: next, studyDays: days });
  }

  function toggleDay(day: number) {
    if (pending) return;
    const nextDays = days.includes(day)
      ? days.filter((value) => value !== day)
      : [...days, day].sort((a, b) => a - b);
    persist({ dailyGoalMinutes: goal, studyDays: nextDays });
  }

  return (
    <div className="mt-4">
      <fieldset disabled={pending}>
        <legend className={`${v4Muted} text-xs font-semibold`}>
          Daily goal
        </legend>
        <p className={`${v4Muted} mt-1`}>
          How long today&apos;s plan should be.
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {V4_DAILY_GOAL_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={`${v4BtnSecondary} ${
                goal === option
                  ? "!border-[color:var(--v4-green)] !bg-[color:var(--v4-sage)]"
                  : ""
              }`}
              aria-pressed={goal === option}
              onClick={() => pickGoal(option)}
            >
              {option} min
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4" disabled={pending}>
        <legend className={`${v4Muted} text-xs font-semibold`}>
          Study days
        </legend>
        <p className={`${v4Muted} mt-1`}>
          A day you turn off is a rest day.
        </p>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {DAY_BUTTONS.map((option) => {
            const on = days.includes(option.day);
            return (
              <button
                key={option.label}
                type="button"
                className={`${v4BtnSecondary} !px-0 text-xs ${
                  on
                    ? "!border-[color:var(--v4-green)] !bg-[color:var(--v4-sage)]"
                    : ""
                }`}
                aria-pressed={on}
                aria-label={option.label}
                onClick={() => toggleDay(option.day)}
              >
                {option.short}
              </button>
            );
          })}
        </div>
      </fieldset>

      {error ? (
        <p className="mt-2 text-xs text-[color:var(--v4-ink-secondary)]" role="status">
          {error}
        </p>
      ) : null}
    </div>
  );
}
