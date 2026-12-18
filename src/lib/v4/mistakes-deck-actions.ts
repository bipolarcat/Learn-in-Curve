"use server";

import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { gradeDeckAnswer, isWrittenDeckQuestion } from "@/lib/v4/deck-retry";
import { scheduleAfterCorrect, scheduleAfterMiss } from "@/lib/v4/mistakes-deck";
import { syncMistakesDeck } from "@/lib/v4/mistakes-deck-sync";
import { normalizePocketOptions } from "@/lib/v4/pocket-practice";
import { revalidateV4PracticeSurfaces } from "@/lib/v4/refresh-practice-deck";

export async function syncMyMistakesDeck(
  course: "pmq" | "pfq",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };
  const supabase = await createClient();
  const tier =
    course === "pfq"
      ? await getPfqTier(supabase, user.id)
      : await getPmqTier(supabase, user.id);
  await syncMistakesDeck({
    supabase,
    userId: user.id,
    course,
    courseId: course === "pfq" ? PFQ_COURSE_ID : PMQ_COURSE_ID,
    tier,
  });
  revalidateV4PracticeSurfaces();
  return { ok: true };
}

export async function submitDeckRetry(input: {
  course: "pmq" | "pfq";
  questionId: string;
  submittedAnswer: string | Record<string, string>;
}): Promise<
  | {
      ok: true;
      correct: boolean;
      cleared: boolean;
      explanation: string;
      gaps: Record<string, boolean> | null;
      correctAnswer: string;
    }
  | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("mistakes_deck")
    .select(
      "question_id, last_missed_at, next_due_at, correct_streak, cleared_at, course",
    )
    .eq("user_id", user.id)
    .eq("course", input.course)
    .eq("question_id", input.questionId)
    .maybeSingle();

  if (error || !row) return { ok: false, error: "Not in the deck" };
  if (row.cleared_at) {
    return {
      ok: true,
      correct: true,
      cleared: true,
      explanation: "",
      gaps: null,
      correctAnswer: "",
    };
  }

  let correct = false;
  let explanation = "";
  let gaps: Record<string, boolean> | null = null;
  let correctAnswer = "";
  if (input.course === "pmq") {
    const { data: question } = await supabase
      .from("questions")
      .select("question_type, correct_answer, options, explanation")
      .eq("id", input.questionId)
      .maybeSingle();
    const questionType = String(question?.question_type ?? "");
    if (isWrittenDeckQuestion(questionType)) {
      return { ok: false, error: "That question is not on the deck" };
    }
    if (
      questionType === "select_from_list" &&
      (typeof input.submittedAnswer !== "object" ||
        input.submittedAnswer == null ||
        Array.isArray(input.submittedAnswer))
    ) {
      return { ok: false, error: "Pick each gap" };
    }
    if (
      questionType !== "select_from_list" &&
      typeof input.submittedAnswer !== "string"
    ) {
      return { ok: false, error: "Pick an answer" };
    }
    const graded = gradeDeckAnswer({
      questionType: questionType === "select_from_list" ? questionType : "multiple_choice",
      expected: question?.correct_answer,
      submitted: input.submittedAnswer,
      options: question?.options,
    });
    correct = graded.correct;
    gaps = graded.gaps;
    explanation = explanationText(question?.explanation);
    correctAnswer =
      typeof question?.correct_answer === "string" ? question.correct_answer : "";
  } else {
    const { data: question } = await supabase
      .from("pfq_questions")
      .select("answer, options, explanation")
      .eq("id", input.questionId)
      .maybeSingle();
    if (typeof input.submittedAnswer !== "string") {
      return { ok: false, error: "Pick an answer" };
    }
    const options = normalizePocketOptions(question?.options);
    if (options) {
      correct = gradeDeckAnswer({
        questionType: "multiple_choice",
        expected: question?.answer,
        submitted: input.submittedAnswer,
        options,
      }).correct;
    } else {
      const expected = String(question?.answer ?? "").trim().toLowerCase();
      correct =
        expected.length > 0 &&
        expected === input.submittedAnswer.trim().toLowerCase();
    }
    explanation = explanationText(question?.explanation);
    correctAnswer = typeof question?.answer === "string" ? question.answer : "";
  }

  const now = new Date();
  const current = {
    lastMissedAt: new Date(row.last_missed_at as string),
    nextDueAt: new Date(row.next_due_at as string),
    correctStreak: Number(row.correct_streak) || 0,
    clearedAt: row.cleared_at ? new Date(row.cleared_at as string) : null,
  };
  const next = correct
    ? scheduleAfterCorrect(current, now)
    : scheduleAfterMiss(now);

  const { error: updateError } = await supabase
    .from("mistakes_deck")
    .update({
      last_missed_at: next.lastMissedAt.toISOString(),
      next_due_at: next.nextDueAt.toISOString(),
      correct_streak: next.correctStreak,
      cleared_at: next.clearedAt ? next.clearedAt.toISOString() : null,
      updated_at: now.toISOString(),
    })
    .eq("user_id", user.id)
    .eq("course", input.course)
    .eq("question_id", input.questionId);

  if (updateError) {
    console.error("deck retry update failed:", updateError.message);
    return { ok: false, error: "Could not save retry" };
  }

  revalidateV4PracticeSurfaces();

  return {
    ok: true,
    correct,
    cleared: Boolean(next.clearedAt),
    explanation,
    gaps,
    correctAnswer,
  };
}

function explanationText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
