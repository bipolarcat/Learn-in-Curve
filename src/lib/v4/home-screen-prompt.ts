import type { SupabaseClient } from "@supabase/supabase-js";
import { reachedSecondStudyDay } from "@/lib/v4/pwa";

/**
 * Read-only. True once any course streak has reached a second study day.
 * Failure hides the prompt. It does not write learner rows.
 */
export async function loadHomeScreenPromptEligible(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_course_stats")
    .select("longest_streak")
    .eq("user_id", userId);

  if (error) {
    console.error("home screen prompt streak query failed:", error.message);
    return false;
  }

  const streaks = (data ?? []).map((row) => {
    const value = (row as { longest_streak?: number | null }).longest_streak;
    return Number(value ?? 0);
  });
  return reachedSecondStudyDay(streaks);
}
