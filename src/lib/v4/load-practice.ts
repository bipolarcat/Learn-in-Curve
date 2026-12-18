import type { SupabaseClient, User } from "@supabase/supabase-js";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";
import { buildV4PracticeModel, mockListStatus } from "@/lib/v4/practice-model";
import { PFQ_DURATION_SECONDS, PFQ_QUESTION_COUNT } from "@/lib/pfq/outcomes";
import {
  countDeckRows,
  listDueDeckRows,
  syncMistakesDeck,
} from "@/lib/v4/mistakes-deck-sync";
import { backfillMistakesDeckIfEmpty } from "@/lib/v4/practice-deck-guard";
import { toDeckQuestion, type DeckQuestion } from "@/lib/v4/deck-retry";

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
  const [tier, dueRows, deckRows, mockStatus] = await Promise.all([
    course === "pfq"
      ? getPfqTier(supabase, user.id)
      : getPmqTier(supabase, user.id),
    listDueDeckRows(supabase, user.id, course),
    countDeckRows(supabase, user.id, course),
    loadMockStatus(supabase, user.id, course),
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
    const questions = await loadDeckQuestions(
      supabase,
      course,
      dueRows.map((r) => String(r.question_id)),
    );
    return buildV4PracticeModel({
      course,
      tier,
      dueCount: questions.length,
      questions,
      mockStatus,
    });
  }

  const freshRows = await listDueDeckRows(supabase, user.id, course);
  const questions = await loadDeckQuestions(
    supabase,
    course,
    freshRows.map((r) => String(r.question_id)),
  );
  return buildV4PracticeModel({
    course,
    tier,
    dueCount: questions.length,
    questions,
    mockStatus,
  });
}

const PMQ_OPEN = new Set(["active", "break", "self_assessing", "grading"]);

async function loadMockStatus(
  supabase: SupabaseClient,
  userId: string,
  course: SlyPlanCourse,
): Promise<Record<number, string>> {
  const status: Record<number, string> = {};
  if (course === "pmq") {
    const { data, error } = await supabase
      .from("exam_sessions")
      .select("exam_set, status, total_score, max_score, deadline_at, started_at")
      .eq("user_id", userId)
      .eq("course_id", PMQ_COURSE_ID)
      .in("exam_set", [1, 2, 3, 4])
      .order("started_at", { ascending: false });
    if (error) {
      console.error("practice mock status failed:", error.message);
      return status;
    }
    for (const row of data ?? []) {
      const set = Number(row.exam_set);
      if (!set || status[set]) continue;
      const state = String(row.status ?? "");
      const overdue =
        PMQ_OPEN.has(state) &&
        typeof row.deadline_at === "string" &&
        Date.now() > new Date(row.deadline_at).getTime();
      status[set] = mockListStatus({
        started: true,
        inProgress: PMQ_OPEN.has(state) && !overdue,
        timedOut: state === "expired" || overdue,
        score: typeof row.total_score === "number" ? row.total_score : null,
        maxScore: typeof row.max_score === "number" ? row.max_score : null,
      });
    }
    return status;
  }

  const { data, error } = await supabase
    .from("pfq_attempts")
    .select("mock_set, score, submitted_at, started_at")
    .eq("user_id", userId)
    .not("mock_set", "is", null)
    .order("started_at", { ascending: false });
  if (error) {
    console.error("practice pfq mock status failed:", error.message);
    return status;
  }
  for (const row of data ?? []) {
    const set = Number(row.mock_set);
    if (!set || status[set]) continue;
    const submitted = Boolean(row.submitted_at);
    const startedAt = typeof row.started_at === "string" ? row.started_at : null;
    const overdue =
      !submitted &&
      startedAt != null &&
      Date.now() > new Date(startedAt).getTime() + PFQ_DURATION_SECONDS * 1000;
    status[set] = mockListStatus({
      started: true,
      inProgress: !submitted && !overdue,
      timedOut: overdue,
      score: typeof row.score === "number" ? row.score : null,
      maxScore: PFQ_QUESTION_COUNT,
    });
  }
  return status;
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
      .select("id, prompt, options, question_type")
      .in("id", ids);
    if (error) {
      console.error("deck pmq questions failed:", error.message);
      return [];
    }
    const byId = new Map((data ?? []).map((q) => [String(q.id), q]));
    return ids.flatMap((id) => {
      const q = byId.get(id);
      if (!q) return [];
      const question = toDeckQuestion({
        id,
        prompt: String(q.prompt ?? ""),
        kind: "pmq",
        questionType: typeof q.question_type === "string" ? q.question_type : null,
        options: q.options,
      });
      return question ? [question] : [];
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
    const question = toDeckQuestion({
      id,
      prompt: String(q.stem ?? ""),
      kind: "pfq",
      questionType: null,
      options: q.options,
    });
    return question ? [question] : [];
  });
}
