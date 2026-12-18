"use server";

import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import {
  scheduleAfterCorrect,
  scheduleAfterMiss,
  type DeckSchedule,
} from "@/lib/v4/mistakes-deck";
import { loadPfqFreeSampleIdSet } from "@/lib/v4/load-pocket";
import {
  gradePocketChoice,
  normalizePocketOptions,
  pfqPocketQuestionAllowed,
  pmqPocketContextAllowed,
  type CourseTier,
} from "@/lib/v4/pocket-practice";

export type PocketAnswerResult =
  | {
      ok: true;
      correct: boolean;
      cleared: boolean;
      saved: boolean;
      explanation: string;
      correctAnswer: string;
    }
  | { ok: false; error: string };

type DeckState = DeckSchedule & { clearedAt: Date | null };

/**
 * Marks one pocket answer and updates the Mistakes deck the way Practice
 * does. Does not write quiz attempts, coverage signals, or scores.
 */
export async function submitPocketAnswer(input: {
  course: "pmq" | "pfq";
  questionId: string;
  submittedAnswer: string;
}): Promise<PocketAnswerResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };
  if (input.course !== "pmq" && input.course !== "pfq") {
    return { ok: false, error: "That question is not available." };
  }
  const questionId = String(input.questionId ?? "").trim();
  const submitted = String(input.submittedAnswer ?? "").trim();
  if (!questionId || questionId.length > 200 || !submitted || submitted.length > 8) {
    return { ok: false, error: "That question is not available." };
  }

  const supabase = await createClient();
  const [tier, deck] = await Promise.all([
    input.course === "pfq"
      ? getPfqTier(supabase, user.id)
      : getPmqTier(supabase, user.id),
    loadDeckState(supabase, user.id, input.course, questionId),
  ]);

  let marked:
    | { ok: true; correct: boolean; explanation: string; correctAnswer: string }
    | { ok: false; error: string };
  try {
    marked =
      input.course === "pmq"
        ? await markPmq(supabase, tier, questionId, submitted, deck != null)
        : await markPfq(tier, questionId, submitted, deck != null);
  } catch (err) {
    console.error("pocket mark failed:", err);
    return { ok: false, error: "Could not mark this question." };
  }
  if (!marked.ok) return marked;

  const written = await writeDeck({
    supabase,
    userId: user.id,
    course: input.course,
    questionId,
    existing: deck,
    correct: marked.correct,
  });
  if (!written.ok) return { ok: false, error: "Could not save this answer." };

  return {
    ok: true,
    correct: marked.correct,
    cleared: written.cleared,
    saved: written.saved,
    explanation: marked.explanation,
    correctAnswer: marked.correctAnswer,
  };
}

async function loadDeckState(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  course: "pmq" | "pfq",
  questionId: string,
): Promise<DeckState | null> {
  const { data, error } = await supabase
    .from("mistakes_deck")
    .select("last_missed_at, next_due_at, correct_streak, cleared_at")
    .eq("user_id", userId)
    .eq("course", course)
    .eq("question_id", questionId)
    .maybeSingle();
  if (error || !data) return null;
  const lastMissedAt = new Date(data.last_missed_at as string);
  const nextDueAt = new Date(data.next_due_at as string);
  if (Number.isNaN(lastMissedAt.getTime()) || Number.isNaN(nextDueAt.getTime())) {
    return null;
  }
  return {
    lastMissedAt,
    nextDueAt,
    correctStreak: Number(data.correct_streak) || 0,
    clearedAt: data.cleared_at ? new Date(data.cleared_at as string) : null,
  };
}

async function markPmq(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tier: CourseTier,
  questionId: string,
  submitted: string,
  inDeck: boolean,
): Promise<
  | {
      ok: true;
      correct: boolean;
      explanation: string;
      correctAnswer: string;
    }
  | { ok: false; error: string }
> {
  const { data, error } = await supabase
    .from("questions")
    .select("question_type, context, correct_answer, options, explanation")
    .eq("id", questionId)
    .maybeSingle();
  if (error || !data) return { ok: false, error: "That question is not available." };
  if (data.question_type !== "multiple_choice") {
    return { ok: false, error: "That question is not available." };
  }
  if (!pmqPocketContextAllowed(String(data.context ?? ""), tier, inDeck)) {
    return { ok: false, error: "That question is not available." };
  }
  const options = normalizePocketOptions(data.options);
  if (!options || typeof data.correct_answer !== "string") {
    return { ok: false, error: "Could not mark this question." };
  }
  return {
    ok: true,
    correct: gradePocketChoice({
      expected: data.correct_answer,
      submitted,
      options,
    }),
    explanation: explanationText(data.explanation),
    correctAnswer: data.correct_answer,
  };
}

async function markPfq(
  tier: CourseTier,
  questionId: string,
  submitted: string,
  inDeck: boolean,
): Promise<
  | {
      ok: true;
      correct: boolean;
      explanation: string;
      correctAnswer: string;
    }
  | { ok: false; error: string }
> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("pfq_questions")
    .select("type, answer, options, mock_set, active, explanation")
    .eq("id", questionId)
    .maybeSingle();
  if (error || !data) return { ok: false, error: "That question is not available." };

  let inFreeSample = false;
  if (tier === "starter" && !inDeck) {
    const free = await loadPfqFreeSampleIdSet();
    inFreeSample = free.has(questionId);
  }
  const mockSet = data.mock_set == null ? null : Number(data.mock_set);
  if (
    !pfqPocketQuestionAllowed({
      tier,
      inDeck,
      active: data.active !== false,
      type: String(data.type ?? ""),
      mockSet: Number.isInteger(mockSet) ? mockSet : null,
      inFreeSample,
    })
  ) {
    return { ok: false, error: "That question is not available." };
  }
  const options = normalizePocketOptions(data.options);
  if (!options || typeof data.answer !== "string") {
    return { ok: false, error: "Could not mark this question." };
  }
  return {
    ok: true,
    correct: gradePocketChoice({
      expected: data.answer,
      submitted,
      options,
    }),
    explanation: explanationText(data.explanation),
    correctAnswer: data.answer,
  };
}

function explanationText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function writeDeck(input: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  course: "pmq" | "pfq";
  questionId: string;
  existing: DeckState | null;
  correct: boolean;
}): Promise<{ ok: true; cleared: boolean; saved: boolean } | { ok: false }> {
  const now = new Date();
  if (input.existing?.clearedAt && input.correct) {
    return { ok: true, cleared: true, saved: false };
  }
  if (!input.existing && input.correct) {
    return { ok: true, cleared: false, saved: false };
  }

  const next = input.existing
    ? input.correct
      ? scheduleAfterCorrect(input.existing, now)
      : scheduleAfterMiss(now)
    : scheduleAfterMiss(now);

  const fields = {
    last_missed_at: next.lastMissedAt.toISOString(),
    next_due_at: next.nextDueAt.toISOString(),
    correct_streak: next.correctStreak,
    cleared_at: next.clearedAt ? next.clearedAt.toISOString() : null,
    updated_at: now.toISOString(),
  };

  if (!input.existing) {
    const { error } = await input.supabase.from("mistakes_deck").insert({
      user_id: input.userId,
      course: input.course,
      question_id: input.questionId,
      first_missed_at: now.toISOString(),
      ...fields,
    });
    if (error) {
      console.error("pocket deck insert failed:", error.message);
      return { ok: false };
    }
    return { ok: true, cleared: false, saved: true };
  }

  const { error } = await input.supabase
    .from("mistakes_deck")
    .update(fields)
    .eq("user_id", input.userId)
    .eq("course", input.course)
    .eq("question_id", input.questionId);
  if (error) {
    console.error("pocket deck update failed:", error.message);
    return { ok: false };
  }
  return { ok: true, cleared: Boolean(next.clearedAt), saved: true };
}
