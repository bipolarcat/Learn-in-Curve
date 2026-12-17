"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  isDailyGoalMinutes,
  resolveStudyDays,
  studyDaysToMask,
} from "@/lib/v4/study-settings";

export type SaveStudySettingsResult =
  | { ok: true }
  | { ok: false; error: string };

export async function saveStudySettings(input: {
  dailyGoalMinutes: number;
  studyDays: number[];
}): Promise<SaveStudySettingsResult> {
  if (!isDailyGoalMinutes(input.dailyGoalMinutes)) {
    return { ok: false, error: "Pick 10, 20 or 40 minutes." };
  }
  if (!Array.isArray(input.studyDays)) {
    return { ok: false, error: "Pick the days you want to study." };
  }

  const studyDays = resolveStudyDays(input.studyDays);
  const mask = studyDaysToMask(studyDays);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      error: "You need to be signed in to save study settings.",
    };
  }

  const { error } = await supabase.from("learner_study_settings").upsert(
    {
      user_id: user.id,
      daily_goal_minutes: input.dailyGoalMinutes,
      study_day_mask: mask,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    console.error("v4 study settings save failed:", error.message);
    return { ok: false, error: "Could not save study settings. Try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/you");
  return { ok: true };
}
