/**
 * Mastery job (LIC-245).
 *
 * Reads past quiz, mock and recall answers. Writes only `learner_lo_mastery`.
 * Runs at request time when `v4_sly` is on and the learner has Sly.
 * Never called while the flag is off. The Pro trial trigger is LIC-243:
 * call `runMasteryJob` from there when a trial starts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { loNumberFromLabel } from "@/lib/pmq/lo-number";
import { isPracticeQuizContext } from "@/lib/pmq/quiz-sets";
import {
  aggregateMastery,
  masteryJobShouldRun,
  writeLearnerMastery,
  type MasteryAnswer,
  type MasterySource,
  type MasteryWriteClient,
} from "@/lib/sly/mastery";

type LoadResult = { answers: MasteryAnswer[]; error: string | null };

export function pmqAttemptToAnswer(row: {
  course_id?: string | null;
  learning_objective?: string | null;
  is_correct?: boolean | null;
  context?: string | null;
}): MasteryAnswer | null {
  if (row.is_correct !== true && row.is_correct !== false) return null;
  const courseId = row.course_id ?? "";
  if (!courseId) return null;
  const loNumber = loNumberFromLabel(row.learning_objective);
  if (loNumber == null) return null;
  const context = row.context ?? "";
  let source: MasterySource | null = null;
  if (context === "mock_exam") source = "mock";
  else if (isPracticeQuizContext(context)) source = "quiz";
  if (!source) return null;
  return { courseId, loNumber, correct: row.is_correct, source };
}

/** One completed recall activity is one item. Correct when there were no wrong turns. */
export function slyAnswerToMastery(row: {
  course_id?: string | null;
  lo_number?: number | null;
  correct?: boolean | null;
}): MasteryAnswer | null {
  if (row.correct !== true && row.correct !== false) return null;
  const courseId = row.course_id ?? "";
  if (!courseId) return null;
  const loNumber = row.lo_number;
  if (typeof loNumber !== "number" || loNumber < 1 || loNumber > 24) return null;
  return { courseId, loNumber, correct: row.correct, source: "sly" };
}

export function recallAttemptToAnswer(row: {
  course_id?: string | null;
  lo_number?: number | null;
  outcome?: string | null;
  wrong_turns?: number | null;
}): MasteryAnswer | null {
  if (row.outcome !== "completed") return null;
  const loNumber = row.lo_number;
  if (typeof loNumber !== "number" || loNumber < 1 || loNumber > 24) return null;
  const courseId = row.course_id || PMQ_COURSE_ID;
  return {
    courseId,
    loNumber,
    correct: (row.wrong_turns ?? 0) === 0,
    source: "recall",
  };
}

export function pfqLoNumber(
  objective: unknown,
  learningOutcome: unknown,
): number | null {
  if (typeof objective === "number" && objective >= 1 && objective <= 10) {
    return objective;
  }
  const parsed = loNumberFromLabel(
    typeof learningOutcome === "string" ? learningOutcome : null,
  );
  if (parsed != null && parsed <= 10) return parsed;
  return null;
}

async function loadPmqAnswers(
  supabase: SupabaseClient,
  userId: string,
): Promise<LoadResult> {
  const { data, error } = await supabase
    .from("attempts")
    .select("course_id, learning_objective, is_correct, context")
    .eq("user_id", userId);
  if (error) return { answers: [], error: error.message };
  const answers: MasteryAnswer[] = [];
  for (const row of data ?? []) {
    const mapped = pmqAttemptToAnswer(row);
    if (mapped) answers.push(mapped);
  }
  return { answers, error: null };
}

async function loadRecallAnswers(
  supabase: SupabaseClient,
  userId: string,
): Promise<LoadResult> {
  const { data, error } = await supabase
    .from("activity_attempts")
    .select("course_id, lo_number, outcome, wrong_turns")
    .eq("user_id", userId);
  if (error) return { answers: [], error: error.message };
  const answers: MasteryAnswer[] = [];
  for (const row of data ?? []) {
    const mapped = recallAttemptToAnswer(row);
    if (mapped) answers.push(mapped);
  }
  return { answers, error: null };
}

async function loadSlyAnswers(
  supabase: SupabaseClient,
  userId: string,
): Promise<LoadResult> {
  const { data, error } = await supabase
    .from("sly_session_answers")
    .select("course_id, lo_number, correct")
    .eq("user_id", userId);
  if (error) return { answers: [], error: error.message };
  const answers: MasteryAnswer[] = [];
  for (const row of data ?? []) {
    const mapped = slyAnswerToMastery(row);
    if (mapped) answers.push(mapped);
  }
  return { answers, error: null };
}

async function rowsIn<T>(
  ids: string[],
  fetchChunk: (chunk: string[]) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
): Promise<{ rows: T[]; error: string | null }> {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { data, error } = await fetchChunk(chunk);
    if (error) return { rows: [], error: error.message };
    rows.push(...(data ?? []));
  }
  return { rows, error: null };
}

async function loadPfqAnswers(
  admin: SupabaseClient,
  userId: string,
): Promise<LoadResult> {
  const { data: sessions, error: sessionError } = await admin
    .from("pfq_practice_sessions")
    .select("id")
    .eq("user_id", userId);
  if (sessionError) return { answers: [], error: sessionError.message };

  const sessionIds = (sessions ?? []).map((row) => String(row.id));
  const practice = await rowsIn<{
    question_id: string;
    correct: boolean | null;
  }>(sessionIds, (chunk) =>
    admin
      .from("pfq_practice_answers")
      .select("question_id, correct")
      .in("session_id", chunk),
  );
  if (practice.error) return { answers: [], error: practice.error };

  const { data: attempts, error: attemptError } = await admin
    .from("pfq_attempts")
    .select("id")
    .eq("user_id", userId)
    .not("submitted_at", "is", null);
  if (attemptError) return { answers: [], error: attemptError.message };

  const attemptIds = (attempts ?? []).map((row) => String(row.id));
  const mocks = await rowsIn<{
    question_id: string;
    correct: boolean | null;
  }>(attemptIds, (chunk) =>
    admin.from("pfq_answers").select("question_id, correct").in("attempt_id", chunk),
  );
  if (mocks.error) return { answers: [], error: mocks.error };

  const questionIds = [
    ...new Set(
      [...practice.rows, ...mocks.rows].map((row) => String(row.question_id)),
    ),
  ];
  const questions = await rowsIn<{
    id: string;
    objective: number | null;
    learning_outcome: string | null;
  }>(questionIds, (chunk) =>
    admin
      .from("pfq_questions")
      .select("id, objective, learning_outcome")
      .in("id", chunk),
  );
  if (questions.error) return { answers: [], error: questions.error };

  const byId = new Map(questions.rows.map((row) => [String(row.id), row]));
  const answers: MasteryAnswer[] = [];

  const push = (
    row: { question_id: string; correct: boolean | null },
    source: "quiz" | "mock",
  ) => {
    if (row.correct !== true && row.correct !== false) return;
    const question = byId.get(String(row.question_id));
    if (!question) return;
    const loNumber = pfqLoNumber(question.objective, question.learning_outcome);
    if (loNumber == null) return;
    answers.push({
      courseId: PFQ_COURSE_ID,
      loNumber,
      correct: row.correct,
      source,
    });
  };

  for (const row of practice.rows) push(row, "quiz");
  for (const row of mocks.rows) push(row, "mock");
  return { answers, error: null };
}

export async function runMasteryJob(input: {
  supabase: SupabaseClient;
  userId: string;
  feature: string | null | undefined;
  v4Sly: boolean;
  admin?: SupabaseClient | null;
}): Promise<{ ran: boolean; written: number }> {
  if (!masteryJobShouldRun(input.v4Sly, input.feature)) {
    return { ran: false, written: 0 };
  }

  const pmq = await loadPmqAnswers(input.supabase, input.userId);
  if (pmq.error) {
    console.error("sly mastery pmq:", pmq.error);
    return { ran: false, written: 0 };
  }
  const recall = await loadRecallAnswers(input.supabase, input.userId);
  if (recall.error) {
    console.error("sly mastery recall:", recall.error);
    return { ran: false, written: 0 };
  }
  const sly = await loadSlyAnswers(input.supabase, input.userId);
  if (sly.error) {
    console.error("sly mastery session:", sly.error);
    return { ran: false, written: 0 };
  }

  let pfq: MasteryAnswer[] = [];
  if (input.admin) {
    const loaded = await loadPfqAnswers(input.admin, input.userId);
    if (loaded.error) {
      console.error("sly mastery pfq:", loaded.error);
      return { ran: false, written: 0 };
    }
    pfq = loaded.answers;
  }

  const rows = aggregateMastery([
    ...pmq.answers,
    ...recall.answers,
    ...sly.answers,
    ...pfq,
  ]);
  try {
    const written = await writeLearnerMastery(
      input.supabase as unknown as MasteryWriteClient,
      input.userId,
      rows,
    );
    return { ran: true, written };
  } catch (err) {
    console.error("sly mastery write:", err);
    return { ran: false, written: 0 };
  }
}
