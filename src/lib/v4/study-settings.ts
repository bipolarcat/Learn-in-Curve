/**
 * Daily goal and study days (LIC-239).
 * No row in learner_study_settings means 20 minutes and all seven days.
 * study_day_mask bits follow Date.getDay(): bit 0 Sunday ... bit 6 Saturday.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export const V4_DAILY_GOAL_OPTIONS = [10, 20, 40] as const;
export type V4DailyGoalMinutes = (typeof V4_DAILY_GOAL_OPTIONS)[number];
export const V4_DEFAULT_DAILY_GOAL_MINUTES: V4DailyGoalMinutes = 20;

/** Sunday = 0 ... Saturday = 6. */
export const V4_ALL_STUDY_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export type StudySettings = {
  dailyGoalMinutes: V4DailyGoalMinutes;
  /** Empty means every day is a rest day. */
  studyDays: number[];
};

export function isDailyGoalMinutes(
  value: number,
): value is V4DailyGoalMinutes {
  return value === 10 || value === 20 || value === 40;
}

export function resolveDailyGoal(
  value: number | null | undefined,
): V4DailyGoalMinutes {
  if (value === 10 || value === 20 || value === 40) return value;
  return V4_DEFAULT_DAILY_GOAL_MINUTES;
}

/**
 * null or undefined means all seven days.
 * A passed array is cleaned and may be empty.
 */
export function resolveStudyDays(days: number[] | null | undefined): number[] {
  if (days == null) return [...V4_ALL_STUDY_DAYS];
  const set = new Set<number>();
  for (const day of days) {
    if (Number.isInteger(day) && day >= 0 && day <= 6) set.add(day);
  }
  return [...set].sort((a, b) => a - b);
}

export function studyDaysToMask(days: number[]): number {
  let mask = 0;
  for (const day of resolveStudyDays(days)) {
    mask |= 1 << day;
  }
  return mask;
}

export function maskToStudyDays(mask: number): number[] {
  if (!Number.isInteger(mask) || mask < 0 || mask > 127) {
    return [...V4_ALL_STUDY_DAYS];
  }
  const days: number[] = [];
  for (let day = 0; day < 7; day += 1) {
    if ((mask & (1 << day)) !== 0) days.push(day);
  }
  return days;
}

export function isStudyDay(
  studyDays: number[] | null | undefined,
  date: Date,
): boolean {
  return resolveStudyDays(studyDays).includes(date.getDay());
}

function defaultSettings(): StudySettings {
  return {
    dailyGoalMinutes: V4_DEFAULT_DAILY_GOAL_MINUTES,
    studyDays: [...V4_ALL_STUDY_DAYS],
  };
}

export async function loadStudySettings(
  supabase: SupabaseClient,
  userId: string,
): Promise<StudySettings> {
  const { data, error } = await supabase
    .from("learner_study_settings")
    .select("daily_goal_minutes, study_day_mask")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    if (error) {
      console.error("v4 study settings read failed:", error.message);
    }
    return defaultSettings();
  }

  return {
    dailyGoalMinutes: resolveDailyGoal(Number(data.daily_goal_minutes)),
    studyDays: maskToStudyDays(Number(data.study_day_mask)),
  };
}
