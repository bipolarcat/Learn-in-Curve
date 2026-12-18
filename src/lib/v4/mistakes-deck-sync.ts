import type { SupabaseClient } from "@supabase/supabase-js";
import { isPracticeQuizContext } from "@/lib/pmq/quiz-sets";
import { filterDeckQuestionIds } from "@/lib/v4/deck-retry";
import {
  mergeIncomingMiss,
  starterLastQuizMisses,
  type DeckCourse,
  type DeckMiss,
  type DeckRow,
} from "@/lib/v4/mistakes-deck";

const WRITTEN_LOOKUP_PAGE = 80;

/**
 * Written PMQ questions stay in the table. A retry cannot mark them, so
 * new syncs skip them and reads leave them out of the due list.
 */
async function writtenTypeById(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Record<string, string>> {
  const typeById: Record<string, string> = {};
  const unique = [...new Set(ids.filter(Boolean))];
  for (let i = 0; i < unique.length; i += WRITTEN_LOOKUP_PAGE) {
    const slice = unique.slice(i, i + WRITTEN_LOOKUP_PAGE);
    const { data, error } = await supabase
      .from("questions")
      .select("id, question_type")
      .in("id", slice)
      .in("question_type", ["short_answer", "long_answer"]);
    if (error) {
      console.error("deck written types failed:", error.message);
      continue;
    }
    for (const row of data ?? []) {
      const id = String(row.id ?? "");
      const questionType = String(row.question_type ?? "");
      if (id && questionType) typeById[id] = questionType;
    }
  }
  return typeById;
}

async function withoutWrittenIds<T>(
  supabase: SupabaseClient,
  course: DeckCourse,
  rows: T[],
  idOf: (row: T) => string,
): Promise<T[]> {
  if (course !== "pmq" || rows.length === 0) return rows;
  const ids = rows.map(idOf);
  const typeById = await writtenTypeById(supabase, ids);
  const kept = new Set(filterDeckQuestionIds(ids, typeById));
  return rows.filter((row) => kept.has(idOf(row)));
}

type Tier = "starter" | "pro" | "ai_pro";

function asDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toRow(raw: {
  course: string;
  question_id: string;
  first_missed_at?: string | null;
  last_missed_at: string;
  next_due_at: string;
  correct_streak: number;
  cleared_at: string | null;
}): DeckRow | null {
  const lastMissedAt = asDate(raw.last_missed_at);
  const nextDueAt = asDate(raw.next_due_at);
  if (!lastMissedAt || !nextDueAt) return null;
  if (raw.course !== "pmq" && raw.course !== "pfq") return null;
  const firstMissedAt = asDate(raw.first_missed_at) ?? lastMissedAt;
  return {
    course: raw.course,
    questionId: raw.question_id,
    firstMissedAt,
    lastMissedAt,
    nextDueAt,
    correctStreak: raw.correct_streak,
    clearedAt: asDate(raw.cleared_at),
  };
}

async function loadExisting(
  supabase: SupabaseClient,
  userId: string,
  course: DeckCourse,
): Promise<Map<string, DeckRow>> {
  const { data, error } = await supabase
    .from("mistakes_deck")
    .select(
      "course, question_id, first_missed_at, last_missed_at, next_due_at, correct_streak, cleared_at",
    )
    .eq("user_id", userId)
    .eq("course", course);
  if (error) {
    console.error("mistakes_deck load failed:", error.message);
    return new Map();
  }
  const map = new Map<string, DeckRow>();
  for (const raw of data ?? []) {
    const row = toRow(raw as never);
    if (row) map.set(row.questionId, row);
  }
  return map;
}

async function persistMisses(
  supabase: SupabaseClient,
  userId: string,
  existing: Map<string, DeckRow>,
  misses: DeckMiss[],
): Promise<number> {
  let writes = 0;
  const ordered = [...misses].sort(
    (a, b) => a.missedAt.getTime() - b.missedAt.getTime(),
  );
  for (const miss of ordered) {
    const isNew = !existing.has(miss.questionId);
    const { row, changed } = mergeIncomingMiss(
      existing.get(miss.questionId) ?? null,
      miss,
    );
    if (!changed) continue;
    const payload: Record<string, string | number | null> = {
      user_id: userId,
      course: row.course,
      question_id: row.questionId,
      last_missed_at: row.lastMissedAt.toISOString(),
      next_due_at: row.nextDueAt.toISOString(),
      correct_streak: row.correctStreak,
      cleared_at: row.clearedAt ? row.clearedAt.toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    if (isNew) {
      payload.first_missed_at = row.firstMissedAt.toISOString();
    }
    const { error } = await supabase.from("mistakes_deck").upsert(payload, {
      onConflict: "user_id,course,question_id",
    });
    if (error) {
      console.error("mistakes_deck upsert failed:", error.message);
      continue;
    }
    existing.set(row.questionId, row);
    writes += 1;
  }
  return writes;
}

async function collectPmqMisses(
  supabase: SupabaseClient,
  userId: string,
  courseId: string,
  tier: Tier,
): Promise<DeckMiss[]> {
  const { data, error } = await supabase
    .from("attempts")
    .select("question_id, is_correct, context, learning_objective, attempted_at")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .eq("is_correct", false);

  if (error) {
    console.error("pmq deck attempts failed:", error.message);
    return [];
  }

  type Row = {
    question_id: string;
    context: string | null;
    learning_objective: string | null;
    attempted_at: string;
  };

  const quiz: Row[] = [];
  const mock: Row[] = [];
  for (const raw of data ?? []) {
    const questionId = String(raw.question_id ?? "");
    if (!questionId) continue;
    const context = String(raw.context ?? "");
    const attemptedAt = String(raw.attempted_at ?? "");
    if (!attemptedAt) continue;
    const row: Row = {
      question_id: questionId,
      context,
      learning_objective: raw.learning_objective
        ? String(raw.learning_objective)
        : null,
      attempted_at: attemptedAt,
    };
    if (isPracticeQuizContext(context)) quiz.push(row);
    else if (context === "mock_exam") mock.push(row);
  }

  const quizScoped =
    tier === "starter"
      ? starterLastQuizMisses(
          quiz.map((r) => ({
            ...r,
            attemptedAt: new Date(r.attempted_at),
          })),
          (r) => `${r.context}:${r.learning_objective ?? ""}`,
        )
      : quiz.map((r) => ({ ...r, attemptedAt: new Date(r.attempted_at) }));

  const source = [
    ...quizScoped,
    ...(tier === "starter"
      ? []
      : mock.map((r) => ({ ...r, attemptedAt: new Date(r.attempted_at) }))),
  ];

  return source.map((r) => ({
    course: "pmq" as const,
    questionId: r.question_id,
    missedAt: r.attemptedAt,
  }));
}

async function collectPfqMisses(
  supabase: SupabaseClient,
  userId: string,
  tier: Tier,
): Promise<DeckMiss[]> {
  const misses: DeckMiss[] = [];

  const { data: sessions, error: sessionError } = await supabase
    .from("pfq_practice_sessions")
    .select("id, started_at")
    .eq("user_id", userId)
    .order("started_at", { ascending: false });

  if (sessionError) {
    console.error("pfq deck sessions failed:", sessionError.message);
  }

  const sessionIds = (sessions ?? []).map((s) => s.id as string);
  const lastSessionId = sessionIds[0] ?? null;
  const scopedIds =
    tier === "starter"
      ? lastSessionId
        ? [lastSessionId]
        : []
      : sessionIds;

  if (scopedIds.length > 0) {
    const { data: answers, error } = await supabase
      .from("pfq_practice_answers")
      .select("question_id, correct, answered_at, session_id")
      .in("session_id", scopedIds)
      .eq("correct", false);
    if (error) {
      console.error("pfq deck practice answers failed:", error.message);
    } else {
      for (const row of answers ?? []) {
        const missedAt = asDate(row.answered_at as string | null) ?? new Date();
        const questionId = String(row.question_id ?? "");
        if (!questionId) continue;
        misses.push({ course: "pfq", questionId, missedAt });
      }
    }
  }

  if (tier !== "starter") {
    const { data: attempts, error: attemptError } = await supabase
      .from("pfq_attempts")
      .select("id")
      .eq("user_id", userId)
      .not("submitted_at", "is", null);
    if (attemptError) {
      console.error("pfq deck mock attempts failed:", attemptError.message);
    } else {
      const ids = (attempts ?? []).map((a) => a.id as string);
      if (ids.length > 0) {
        const { data: mockAnswers, error } = await supabase
          .from("pfq_answers")
          .select("question_id, correct, attempt_id")
          .in("attempt_id", ids)
          .eq("correct", false);
        if (error) {
          console.error("pfq deck mock answers failed:", error.message);
        } else {
          for (const row of mockAnswers ?? []) {
            const questionId = String(row.question_id ?? "");
            if (!questionId) continue;
            misses.push({
              course: "pfq",
              questionId,
              missedAt: new Date(),
            });
          }
        }
      }
    }
  }

  return misses;
}

export async function syncMistakesDeck(input: {
  supabase: SupabaseClient;
  userId: string;
  course: DeckCourse;
  courseId: string;
  tier: Tier;
}): Promise<{ wrote: number }> {
  const existing = await loadExisting(
    input.supabase,
    input.userId,
    input.course,
  );
  const collected =
    input.course === "pmq"
      ? await collectPmqMisses(
          input.supabase,
          input.userId,
          input.courseId,
          input.tier,
        )
      : await collectPfqMisses(input.supabase, input.userId, input.tier);
  const misses = await withoutWrittenIds(
    input.supabase,
    input.course,
    collected,
    (miss) => miss.questionId,
  );
  const wrote = await persistMisses(
    input.supabase,
    input.userId,
    existing,
    misses,
  );
  return { wrote };
}

/** Every deck row for this course, including cleared and not-yet-due cards. */
export async function countDeckRows(
  supabase: SupabaseClient,
  userId: string,
  course: DeckCourse,
): Promise<number | null> {
  const { count, error } = await supabase
    .from("mistakes_deck")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("course", course);
  if (error) {
    console.error("mistakes_deck row count failed:", error.message);
    return null;
  }
  return count ?? 0;
}

export async function countDueRetries(
  supabase: SupabaseClient,
  userId: string,
  course: DeckCourse,
  now: Date = new Date(),
): Promise<number> {
  const rows = await listDueDeckRows(supabase, userId, course, now);
  return rows.length;
}

export async function listDueDeckRows(
  supabase: SupabaseClient,
  userId: string,
  course: DeckCourse,
  now: Date = new Date(),
) {
  const { data, error } = await supabase
    .from("mistakes_deck")
    .select(
      "question_id, next_due_at, correct_streak, last_missed_at, course",
    )
    .eq("user_id", userId)
    .eq("course", course)
    .is("cleared_at", null)
    .lte("next_due_at", now.toISOString())
    .order("next_due_at", { ascending: true });
  if (error) {
    console.error("mistakes_deck list failed:", error.message);
    return [];
  }
  return withoutWrittenIds(
    supabase,
    course,
    data ?? [],
    (row) => String(row.question_id),
  );
}
