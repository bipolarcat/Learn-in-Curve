import type { SupabaseClient, User } from "@supabase/supabase-js";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";
import { buildV4PracticeModel } from "@/lib/v4/practice-model";
import {
  countDueRetries,
  listDueDeckRows,
  syncMistakesDeck,
} from "@/lib/v4/mistakes-deck-sync";
import type { DeckQuestion } from "@/components/v4/practice/DeckRetryCard";

export async function loadV4Practice(
  supabase: SupabaseClient,
  user: User,
  course: SlyPlanCourse,
) {
  const courseId = course === "pfq" ? PFQ_COURSE_ID : PMQ_COURSE_ID;
  const tier =
    course === "pfq"
      ? await getPfqTier(supabase, user.id)
      : await getPmqTier(supabase, user.id);

  await syncMistakesDeck({
    supabase,
    userId: user.id,
    course,
    courseId,
    tier,
  });

  const [dueCount, dueRows] = await Promise.all([
    countDueRetries(supabase, user.id, course),
    listDueDeckRows(supabase, user.id, course),
  ]);

  const ids = dueRows.map((r) => String(r.question_id));
  const questions = await loadDeckQuestions(supabase, course, ids);

  return buildV4PracticeModel({
    course,
    tier,
    dueCount,
    questions,
  });
}

async function loadDeckQuestions(
  supabase: SupabaseClient,
  course: SlyPlanCourse,
  ids: string[],
): Promise<DeckQuestion[]> {
  if (ids.length === 0) return [];
  if (course === "pmq") {
    const { data, error } = await supabase
      .from("questions")
      .select("id, prompt, options")
      .in("id", ids);
    if (error) {
      console.error("deck pmq questions failed:", error.message);
      return [];
    }
    const byId = new Map((data ?? []).map((q) => [String(q.id), q]));
    return ids.flatMap((id) => {
      const q = byId.get(id);
      if (!q) return [];
      return [
        {
          id,
          prompt: String(q.prompt ?? ""),
          options: (q.options as string[] | Record<string, string> | null) ?? null,
          kind: "pmq" as const,
        },
      ];
    });
  }

  const { data, error } = await supabase
    .from("pfq_questions")
    .select("id, stem, options")
    .in("id", ids);
  if (error) {
    console.error("deck pfq questions failed:", error.message);
    return [];
  }
  const byId = new Map((data ?? []).map((q) => [String(q.id), q]));
  return ids.flatMap((id) => {
    const q = byId.get(id);
    if (!q) return [];
    return [
      {
        id,
        prompt: String(q.stem ?? ""),
        options: (q.options as Record<string, string> | null) ?? null,
        kind: "pfq" as const,
      },
    ];
  });
}
