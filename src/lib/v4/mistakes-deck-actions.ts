"use server";

import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { scheduleAfterCorrect, scheduleAfterMiss } from "@/lib/v4/mistakes-deck";
import { syncMistakesDeck } from "@/lib/v4/mistakes-deck-sync";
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

function answersMatch(
  expected: string | Record<string, string> | null,
  submitted: string | Record<string, string>,
): boolean {
  if (expected == null) return false;
  if (typeof expected === "string") {
    return (
      typeof submitted === "string" &&
      expected.trim().toLowerCase() === submitted.trim().toLowerCase()
    );
  }
  if (typeof submitted !== "object" || submitted == null) return false;
  const keys = Object.keys(expected);
  if (keys.length === 0) return false;
  return keys.every(
    (key) =>
      String(expected[key] ?? "").trim().toLowerCase() ===
      String(submitted[key] ?? "").trim().toLowerCase(),
  );
}

export async function submitDeckRetry(input: {
  course: "pmq" | "pfq";
  questionId: string;
  submittedAnswer: string | Record<string, string>;
}): Promise<
  | { ok: true; correct: boolean; cleared: boolean; explanation: string }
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
    return { ok: true, correct: true, cleared: true, explanation: "" };
  }

  let correct = false;
  let explanation = "";
  if (input.course === "pmq") {
    const { data: question } = await supabase
      .from("questions")
      .select("correct_answer, explanation")
      .eq("id", input.questionId)
      .maybeSingle();
    correct = answersMatch(
      (question?.correct_answer as string | Record<string, string> | null) ??
        null,
      input.submittedAnswer,
    );
    explanation = explanationText(question?.explanation);
  } else {
    const { data: question } = await supabase
      .from("pfq_questions")
      .select("answer, explanation")
      .eq("id", input.questionId)
      .maybeSingle();
    const expected = String(question?.answer ?? "");
    correct =
      typeof input.submittedAnswer === "string" &&
      expected.toLowerCase() === input.submittedAnswer.toLowerCase();
    explanation = explanationText(question?.explanation);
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
  };
}

function explanationText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
