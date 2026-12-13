import type { SupabaseClient } from "@supabase/supabase-js";
import { loNumberFromLabel } from "@/lib/pmq/lo-number";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import type { LoQuizScore } from "@/lib/v4/sly-plan";

export async function getPmqLoQuizScores(
  supabase: SupabaseClient,
  userId: string,
  courseId: string = PMQ_COURSE_ID,
): Promise<LoQuizScore[]> {
  const { data, error } = await supabase
    .from("attempts")
    .select("learning_objective, is_correct")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .or("context.eq.practice_quiz,context.like.quiz_set_%");

  if (error) {
    console.error("v4 pmq quiz scores failed:", error.message);
    return [];
  }

  const byLo = new Map<number, { correct: number; total: number }>();
  for (const row of data ?? []) {
    const lo = loNumberFromLabel(row.learning_objective);
    if (lo == null) continue;
    const entry = byLo.get(lo) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (row.is_correct === true) entry.correct += 1;
    byLo.set(lo, entry);
  }

  return [...byLo.entries()]
    .map(([loNumber, stats]) => ({ loNumber, ...stats }))
    .sort((a, b) => a.loNumber - b.loNumber);
}

export async function getPfqObjectiveQuizScores(
  supabase: SupabaseClient,
  userId: string,
): Promise<LoQuizScore[]> {
  const { data, error } = await supabase
    .from("pfq_coverage_signals")
    .select("learning_outcome, correct")
    .eq("user_id", userId);

  if (error) {
    console.error("v4 pfq quiz scores failed:", error.message);
    return [];
  }

  const byObj = new Map<number, { correct: number; total: number }>();
  for (const row of data ?? []) {
    const raw = String(row.learning_outcome ?? "");
    const obj = Number.parseInt(raw.split(".")[0] ?? "", 10);
    if (!Number.isInteger(obj) || obj < 1 || obj > 10) continue;
    const entry = byObj.get(obj) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (row.correct === true) entry.correct += 1;
    byObj.set(obj, entry);
  }

  return [...byObj.entries()]
    .map(([loNumber, stats]) => ({ loNumber, ...stats }))
    .sort((a, b) => a.loNumber - b.loNumber);
}
