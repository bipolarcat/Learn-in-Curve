"use server";

import { createClient, getCurrentUser } from "@/lib/supabase/server";
import type { QuestionLoMeta } from "@/lib/v4/mock-results";

export async function loadPmqQuestionMeta(
  ids: string[],
): Promise<QuestionLoMeta[]> {
  const user = await getCurrentUser();
  if (!user || ids.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("questions")
    .select("id, learning_objective, explanation, marks")
    .in("id", ids);
  if (error) {
    console.error("pmq question meta failed:", error.message);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: String(row.id),
    learningObjective: row.learning_objective
      ? String(row.learning_objective)
      : null,
    explanation: row.explanation ? String(row.explanation) : null,
    marks: Number(row.marks) || 0,
  }));
}
