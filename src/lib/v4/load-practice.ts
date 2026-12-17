import type { SupabaseClient, User } from "@supabase/supabase-js";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";
import { buildV4PracticeModel } from "@/lib/v4/practice-model";
import {
  countDeckRows,
  countDueRetries,
  listDueDeckRows,
  syncMistakesDeck,
} from "@/lib/v4/mistakes-deck-sync";
import { backfillMistakesDeckIfEmpty } from "@/lib/v4/practice-deck-guard";
import type { DeckQuestion } from "@/components/v4/practice/DeckRetryCard";

/**
 * Read the Mistakes deck and the mock list.
 * A learner with no deck rows for this course gets one sync of old misses.
 * That sync does not bust the route, so the next visit (rows exist) stays a cached read.
 * Quiz, mock and deck-retry actions refresh the deck after that.
 */
export async function loadV4Practice(
  supabase: SupabaseClient,
  user: User,
  course: SlyPlanCourse,
) {
  const courseId = course === "pfq" ? PFQ_COURSE_ID : PMQ_COURSE_ID;
  const [tier, dueCount, dueRows, deckRows] = await Promise.all([
    course === "pfq"
      ? getPfqTier(supabase, user.id)
      : getPmqTier(supabase, user.id),
    countDueRetries(supabase, user.id, course),
    listDueDeckRows(supabase, user.id, course),
    countDeckRows(supabase, user.id, course),
  ]);

  const backfilled = await backfillMistakesDeckIfEmpty({
    rowCount: deckRows,
    sync: () =>
      syncMistakesDeck({
        supabase,
        userId: user.id,
        course,
        courseId,
        tier,
      }),
  });

  if (!backfilled) {
    return buildV4PracticeModel({
      course,
      tier,
      dueCount,
      questions: await loadDeckQuestions(
        supabase,
        course,
        dueRows.map((r) => String(r.question_id)),
      ),
    });
  }

  const [freshDue, freshRows] = await Promise.all([
    countDueRetries(supabase, user.id, course),
    listDueDeckRows(supabase, user.id, course),
  ]);

  return buildV4PracticeModel({
    course,
    tier,
    dueCount: freshDue,
    questions: await loadDeckQuestions(
      supabase,
      course,
      freshRows.map((r) => String(r.question_id)),
    ),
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
