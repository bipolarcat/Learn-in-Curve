"use server";

import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import {
  buildOptionOrdersForAttempt,
  drawPfqMockQuestionIds,
  PFQ_MOCK_SETS,
  parsePfqMockSet,
  type PfqMockSet,
} from "@/lib/pfq/generator";
import { PFQ_DURATION_SECONDS, PFQ_PASS_MARK, PFQ_QUESTION_COUNT } from "@/lib/pfq/outcomes";
import { buildPfqResults, isDisplayAnswerCorrect } from "@/lib/pfq/scoring";
import { toPublicPfqQuestion, assertNoSecretsInPublicPayload } from "@/lib/pfq/public-question";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { canAccessPfqMock } from "@/lib/pfq/tiers";
import { upsertCoverageSignals } from "@/lib/pfq/coverage-signals";
import { refreshLearnerMistakesDeck } from "@/lib/v4/refresh-practice-deck";
import { asQuestionRow } from "@/lib/pfq/question-row";
import type {
  PfqAttemptRow,
  PfqPublicQuestion,
  PfqQuestionRow,
  PfqResultsPayload,
} from "@/lib/pfq/types";

function toPublic(
  q: PfqQuestionRow,
  optionOrder: string[],
): PfqPublicQuestion {
  return toPublicPfqQuestion(q, optionOrder);
}

async function currentUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

async function requirePfqProUser(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const userId = await currentUserId();
  if (!userId) return { ok: false, error: "Sign in required." };
  const authClient = await createClient();
  const tier = await getPfqTier(authClient, userId);
  if (!canAccessPfqMock(tier)) {
    return { ok: false, error: "PFQ Pro is required." };
  }
  return { ok: true, userId };
}

function normalizeGuestToken(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const token = raw.trim();
  if (token.length < 16 || token.length > 128) return null;
  return token;
}

function parseMockSet(raw: unknown): PfqMockSet | null {
  return parsePfqMockSet(raw);
}

async function loadQuestionsByIds(
  ids: string[],
): Promise<Map<string, PfqQuestionRow>> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("pfq_questions")
    .select("*")
    .in("id", ids);
  if (error) throw error;
  const map = new Map<string, PfqQuestionRow>();
  for (const row of data ?? []) {
    const q = asQuestionRow(row as Record<string, unknown>);
    map.set(q.id, q);
  }
  return map;
}

async function assertAttemptAccess(
  attempt: PfqAttemptRow,
  guestToken: string | null,
  userId: string | null,
): Promise<boolean> {
  if (userId && attempt.user_id === userId) return true;
  if (guestToken && attempt.guest_token === guestToken) return true;
  return false;
}

export type StartPfqAttemptResult =
  | {
      ok: true;
      attemptId: string;
      startedAt: string;
      endsAt: string;
      questions: PfqPublicQuestion[];
      answers: Record<string, string | null>;
      flags: string[];
      mockSet: PfqMockSet;
    }
  | { ok: false; error: string };

export async function startPfqAttempt(input: {
  mockSet: PfqMockSet;
  guestToken?: string | null;
}): Promise<StartPfqAttemptResult> {
  try {
    const access = await requirePfqProUser();
    if (!access.ok) return access;
    const userId = access.userId;
    const mockSet = parseMockSet(input.mockSet);
    if (!mockSet) {
      return { ok: false, error: "Pick mock exam 1, 2, or 3." };
    }
    // guest_token column retained for a possible future trial; unused while Pro-gated.
    const guestToken = null;

    const supabase = createServiceClient();

    const { data: prior, error: priorError } = await supabase
      .from("pfq_attempts")
      .select("id, mock_set, started_at, submitted_at")
      .eq("user_id", userId)
      .not("mock_set", "is", null)
      .order("started_at", { ascending: false });
    if (priorError) throw priorError;

    const openSame = (prior ?? []).find(
      (row) => parseMockSet(row.mock_set) === mockSet && !row.submitted_at,
    );
    if (openSame) {
      const loaded = await loadPfqAttempt({ attemptId: String(openSame.id) });
      if (!loaded.ok) return loaded;
      if (loaded.status === "submitted") {
        return { ok: false, error: "This paper is already finished." };
      }
      return {
        ok: true,
        attemptId: loaded.attemptId,
        startedAt: loaded.startedAt,
        endsAt: loaded.endsAt,
        questions: loaded.questions,
        answers: loaded.answers,
        flags: loaded.flags,
        mockSet,
      };
    }

    const finishedSame = (prior ?? []).find(
      (row) => parseMockSet(row.mock_set) === mockSet && row.submitted_at,
    );
    if (finishedSame) {
      return { ok: false, error: "You already sat this paper." };
    }

    const openOther = (prior ?? []).find((row) => {
      const set = parseMockSet(row.mock_set);
      return set != null && set !== mockSet && !row.submitted_at;
    });
    if (openOther) {
      const other = parseMockSet(openOther.mock_set);
      return {
        ok: false,
        error: other
          ? `Finish exam ${other} first.`
          : "Finish your open mock first.",
      };
    }

    const { data: bank, error: bankError } = await supabase
      .from("pfq_questions")
      .select("*")
      .eq("active", true);
    if (bankError) throw bankError;
    if (!bank?.length) {
      return {
        ok: false,
        error: "Question bank is empty. Run npm run seed:pfq after applying the migration.",
      };
    }

    const rows = bank.map((r) => asQuestionRow(r as Record<string, unknown>));
    const questionIds = drawPfqMockQuestionIds(rows, mockSet);
    if (questionIds.length !== PFQ_QUESTION_COUNT) {
      return {
        ok: false,
        error: `Expected ${PFQ_QUESTION_COUNT} questions, drew ${questionIds.length}.`,
      };
    }

    const optionOrders = buildOptionOrdersForAttempt(questionIds);
    const startedAt = new Date();
    const { data: attempt, error: attemptError } = await supabase
      .from("pfq_attempts")
      .insert({
        user_id: userId,
        guest_token: guestToken,
        question_ids: questionIds,
        started_at: startedAt.toISOString(),
        mock_set: mockSet,
      })
      .select("id, started_at")
      .single();
    if (attemptError) throw attemptError;

    const answerRows = questionIds.map((question_id) => ({
      attempt_id: attempt.id,
      question_id,
      selected: null,
      correct: null,
      flagged: false,
      option_order: optionOrders[question_id],
    }));
    const { error: answersError } = await supabase
      .from("pfq_answers")
      .insert(answerRows);
    if (answersError) throw answersError;

    const byId = new Map(rows.map((q) => [q.id, q]));
    const questions = questionIds.map((id) => {
      const q = byId.get(id)!;
      return toPublic(q, optionOrders[id]!);
    });

    assertNoSecretsInPublicPayload({ questions });

    const endsAt = new Date(
      startedAt.getTime() + PFQ_DURATION_SECONDS * 1000,
    ).toISOString();

    return {
      ok: true,
      attemptId: attempt.id,
      startedAt: attempt.started_at,
      endsAt,
      questions,
      answers: Object.fromEntries(questionIds.map((id) => [id, null])),
      flags: [],
      mockSet,
    };
  } catch (err) {
    console.error("[pfq] startAttempt", err);
    return { ok: false, error: "Couldn’t start the mock. Try again." };
  }
}

export type PfqMockSetSummary = {
  mockSet: PfqMockSet;
  /** Unsubmitted sitting for this paper, if any. */
  activeAttemptId: string | null;
  /** Absolute deadline ISO for the active sitting (drives console timer). */
  endsAt: string | null;
  /** Most recent submitted attempt (for View result). */
  latestAttemptId: string | null;
  lastScore: number | null;
  lastSubmittedAt: string | null;
  passed: boolean;
};

export async function listPfqMockSetSummaries(): Promise<
  { ok: true; summaries: PfqMockSetSummary[] } | { ok: false; error: string }
> {
  try {
    const access = await requirePfqProUser();
    if (!access.ok) {
      return {
        ok: true,
        summaries: PFQ_MOCK_SETS.map((mockSet) => ({
          mockSet,
          activeAttemptId: null,
          endsAt: null,
          latestAttemptId: null,
          lastScore: null,
          lastSubmittedAt: null,
          passed: false,
        })),
      };
    }

    const supabase = createServiceClient();
    const loadAttempts = () =>
      supabase
        .from("pfq_attempts")
        .select("id, mock_set, score, submitted_at, started_at")
        .eq("user_id", access.userId)
        .not("mock_set", "is", null)
        .order("started_at", { ascending: false });

    let { data, error } = await loadAttempts();
    if (error) throw error;

    let expired = false;
    for (const raw of data ?? []) {
      if (raw.submitted_at) continue;
      const started = new Date(String(raw.started_at)).getTime();
      if (Date.now() >= started + PFQ_DURATION_SECONDS * 1000) {
        await submitPfqAttempt({
          attemptId: String(raw.id),
          reason: "timeout",
        });
        expired = true;
      }
    }
    if (expired) {
      ({ data, error } = await loadAttempts());
      if (error) throw error;
    }

    type Row = {
      activeAttemptId: string | null;
      endsAt: string | null;
      latestAttemptId: string | null;
      lastScore: number | null;
      lastSubmittedAt: string | null;
      passed: boolean;
    };
    const bySet = new Map<PfqMockSet, Row>();

    for (const raw of data ?? []) {
      const set = parseMockSet(raw.mock_set);
      if (!set) continue;
      const cur = bySet.get(set) ?? {
        activeAttemptId: null,
        endsAt: null,
        latestAttemptId: null,
        lastScore: null,
        lastSubmittedAt: null,
        passed: false,
      };

      if (!raw.submitted_at) {
        if (!cur.activeAttemptId) {
          cur.activeAttemptId = String(raw.id);
          cur.endsAt = new Date(
            new Date(String(raw.started_at)).getTime() +
              PFQ_DURATION_SECONDS * 1000,
          ).toISOString();
        }
      } else if (!cur.latestAttemptId) {
        const score = typeof raw.score === "number" ? raw.score : null;
        cur.latestAttemptId = String(raw.id);
        cur.lastScore = score;
        cur.lastSubmittedAt = String(raw.submitted_at);
        cur.passed = score != null && score >= PFQ_PASS_MARK;
      }
      bySet.set(set, cur);
    }

    const summaries: PfqMockSetSummary[] = PFQ_MOCK_SETS.map((mockSet) => {
      const row = bySet.get(mockSet);
      if (!row) {
        return {
          mockSet,
          activeAttemptId: null,
          endsAt: null,
          latestAttemptId: null,
          lastScore: null,
          lastSubmittedAt: null,
          passed: false,
        };
      }
      return { mockSet, ...row };
    });

    return { ok: true, summaries };
  } catch (err) {
    console.error("[pfq] listMockSetSummaries", err);
    return { ok: false, error: "Couldn’t load mock exams." };
  }
}

export type ResumePfqAttemptResult =
  | {
      ok: true;
      status: "in_progress" | "submitted";
      attemptId: string;
      mockSet: PfqMockSet | null;
      startedAt: string;
      endsAt: string;
      submittedAt: string | null;
      score: number | null;
      questions: PfqPublicQuestion[];
      answers: Record<string, string | null>;
      flags: string[];
      results?: PfqResultsPayload;
    }
  | { ok: false; error: string };

export async function loadPfqAttempt(input: {
  attemptId: string;
  guestToken?: string | null;
}): Promise<ResumePfqAttemptResult> {
  try {
    const access = await requirePfqProUser();
    if (!access.ok) return { ok: false, error: access.error };
    const userId = access.userId;
    const guestToken = normalizeGuestToken(input.guestToken);
    const supabase = createServiceClient();

    const { data: attempt, error } = await supabase
      .from("pfq_attempts")
      .select("*")
      .eq("id", input.attemptId)
      .maybeSingle();
    if (error) throw error;
    if (!attempt) return { ok: false, error: "Attempt not found." };

    const row = attempt as PfqAttemptRow;
    if (!(await assertAttemptAccess(row, guestToken, userId))) {
      return { ok: false, error: "You don’t have access to this attempt." };
    }

    const { data: answers, error: answersError } = await supabase
      .from("pfq_answers")
      .select("question_id, selected, flagged, option_order, correct")
      .eq("attempt_id", row.id);
    if (answersError) throw answersError;

    const questionsById = await loadQuestionsByIds(row.question_ids);
    const answerMap = new Map(
      (answers ?? []).map((a) => [a.question_id as string, a]),
    );

    const questions: PfqPublicQuestion[] = row.question_ids.map((id) => {
      const q = questionsById.get(id);
      if (!q) throw new Error(`Missing question ${id}`);
      const order = (answerMap.get(id)?.option_order as string[]) ?? [
        "a",
        "b",
        "c",
        "d",
      ];
      return toPublic(q, order);
    });

    assertNoSecretsInPublicPayload({ questions });

    const started = new Date(row.started_at).getTime();
    const endsAt = new Date(started + PFQ_DURATION_SECONDS * 1000).toISOString();
    const flags = (answers ?? [])
      .filter((a) => a.flagged)
      .map((a) => a.question_id as string);
    const selected = Object.fromEntries(
      (answers ?? []).map((a) => [a.question_id, a.selected as string | null]),
    );

    if (row.submitted_at) {
      const results = buildPfqResults({
        attemptId: row.id,
        questionIds: row.question_ids,
        questionsById,
        answers: (answers ?? []).map((a) => ({
          question_id: a.question_id as string,
          selected: a.selected as string | null,
          correct: a.correct as boolean | null,
          flagged: Boolean(a.flagged),
          option_order: a.option_order as string[],
        })),
      });
      return {
        ok: true,
        status: "submitted",
        attemptId: row.id,
        mockSet: parseMockSet(row.mock_set),
        startedAt: row.started_at,
        endsAt,
        submittedAt: row.submitted_at,
        score: row.score,
        questions,
        answers: selected,
        flags,
        results,
      };
    }

    // Auto-submit if time already elapsed (reload after expiry).
    if (Date.now() >= started + PFQ_DURATION_SECONDS * 1000) {
      const submitted = await submitPfqAttempt({
        attemptId: row.id,
        guestToken,
        reason: "timeout",
      });
      if (submitted.ok) {
        return loadPfqAttempt(input);
      }
    }

    return {
      ok: true,
      status: "in_progress",
      attemptId: row.id,
      mockSet: parseMockSet(row.mock_set),
      startedAt: row.started_at,
      endsAt,
      submittedAt: null,
      score: null,
      questions,
      answers: selected,
      flags,
    };
  } catch (err) {
    console.error("[pfq] loadAttempt", err);
    return { ok: false, error: "Couldn’t load this attempt." };
  }
}

export async function savePfqAnswer(input: {
  attemptId: string;
  questionId: string;
  selected: string | null;
  guestToken?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const access = await requirePfqProUser();
    if (!access.ok) return access;
    const userId = access.userId;
    const guestToken = normalizeGuestToken(input.guestToken);
    const supabase = createServiceClient();

    const { data: attempt, error } = await supabase
      .from("pfq_attempts")
      .select("*")
      .eq("id", input.attemptId)
      .maybeSingle();
    if (error) throw error;
    if (!attempt) return { ok: false, error: "Attempt not found." };
    const row = attempt as PfqAttemptRow;
    if (row.submitted_at) return { ok: false, error: "Attempt already submitted." };
    if (!(await assertAttemptAccess(row, guestToken, userId))) {
      return { ok: false, error: "Access denied." };
    }
    const started = new Date(row.started_at).getTime();
    if (Date.now() >= started + PFQ_DURATION_SECONDS * 1000) {
      await submitPfqAttempt({
        attemptId: row.id,
        guestToken,
        reason: "timeout",
      });
      return { ok: false, error: "Time is up." };
    }
    if (!row.question_ids.includes(input.questionId)) {
      return { ok: false, error: "Unknown question." };
    }

    const selected =
      input.selected === null || input.selected === ""
        ? null
        : ["a", "b", "c", "d"].includes(input.selected)
          ? input.selected
          : null;

    const { error: updateError } = await supabase
      .from("pfq_answers")
      .update({ selected })
      .eq("attempt_id", input.attemptId)
      .eq("question_id", input.questionId);
    if (updateError) throw updateError;
    return { ok: true };
  } catch (err) {
    console.error("[pfq] saveAnswer", err);
    return { ok: false, error: "Couldn’t save answer." };
  }
}

export async function togglePfqFlag(input: {
  attemptId: string;
  questionId: string;
  flagged: boolean;
  guestToken?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const access = await requirePfqProUser();
    if (!access.ok) return access;
    const userId = access.userId;
    const guestToken = normalizeGuestToken(input.guestToken);
    const supabase = createServiceClient();

    const { data: attempt, error } = await supabase
      .from("pfq_attempts")
      .select("*")
      .eq("id", input.attemptId)
      .maybeSingle();
    if (error) throw error;
    if (!attempt) return { ok: false, error: "Attempt not found." };
    const row = attempt as PfqAttemptRow;
    if (row.submitted_at) return { ok: false, error: "Attempt already submitted." };
    if (!(await assertAttemptAccess(row, guestToken, userId))) {
      return { ok: false, error: "Access denied." };
    }
    const started = new Date(row.started_at).getTime();
    if (Date.now() >= started + PFQ_DURATION_SECONDS * 1000) {
      await submitPfqAttempt({
        attemptId: row.id,
        guestToken,
        reason: "timeout",
      });
      return { ok: false, error: "Time is up." };
    }

    const { error: updateError } = await supabase
      .from("pfq_answers")
      .update({ flagged: Boolean(input.flagged) })
      .eq("attempt_id", input.attemptId)
      .eq("question_id", input.questionId);
    if (updateError) throw updateError;
    return { ok: true };
  } catch (err) {
    console.error("[pfq] toggleFlag", err);
    return { ok: false, error: "Couldn’t update flag." };
  }
}

export type SubmitPfqResult =
  | { ok: true; results: PfqResultsPayload }
  | { ok: false; error: string };

export async function submitPfqAttempt(input: {
  attemptId: string;
  guestToken?: string | null;
  reason?: "manual" | "timeout";
}): Promise<SubmitPfqResult> {
  try {
    const access = await requirePfqProUser();
    if (!access.ok) return { ok: false, error: access.error };
    const userId = access.userId;
    const guestToken = normalizeGuestToken(input.guestToken);
    const supabase = createServiceClient();

    const { data: attempt, error } = await supabase
      .from("pfq_attempts")
      .select("*")
      .eq("id", input.attemptId)
      .maybeSingle();
    if (error) throw error;
    if (!attempt) return { ok: false, error: "Attempt not found." };
    const row = attempt as PfqAttemptRow;
    if (!(await assertAttemptAccess(row, guestToken, userId))) {
      return { ok: false, error: "Access denied." };
    }

    const { data: answers, error: answersError } = await supabase
      .from("pfq_answers")
      .select("question_id, selected, flagged, option_order, correct")
      .eq("attempt_id", row.id);
    if (answersError) throw answersError;

    const questionsById = await loadQuestionsByIds(row.question_ids);

    if (!row.submitted_at) {
      for (const a of answers ?? []) {
        const q = questionsById.get(a.question_id as string);
        if (!q) continue;
        const correct = isDisplayAnswerCorrect(
          q.answer,
          a.selected as string | null,
          a.option_order as string[],
        );
        await supabase
          .from("pfq_answers")
          .update({ correct })
          .eq("attempt_id", row.id)
          .eq("question_id", a.question_id);
        a.correct = correct;
      }
    }

    const results = buildPfqResults({
      attemptId: row.id,
      questionIds: row.question_ids,
      questionsById,
      answers: (answers ?? []).map((a) => ({
        question_id: a.question_id as string,
        selected: a.selected as string | null,
        correct: a.correct as boolean | null,
        flagged: Boolean(a.flagged),
        option_order: a.option_order as string[],
      })),
    });

    if (!row.submitted_at) {
      const { error: stampError } = await supabase
        .from("pfq_attempts")
        .update({
          submitted_at: new Date().toISOString(),
          score: results.score,
        })
        .eq("id", row.id);
      if (stampError) throw stampError;

      // Feed the combined coverage map (most recent answer wins per outcome).
      const byOutcome = new Map<
        string,
        { correct: boolean; question_id: string }
      >();
      for (const chip of results.coverage) {
        if (chip.state === "unattempted") continue;
        const gap = results.gaps.find((g) => g.code === chip.code);
        const review = results.reviews.find(
          (r) => r.learning_outcome === chip.code,
        );
        byOutcome.set(chip.code, {
          correct: chip.state === "correct",
          question_id: gap?.questionId || review?.id || "",
        });
      }
      await upsertCoverageSignals({
        userId,
        source: "mock",
        outcomes: [...byOutcome.entries()].map(([learning_outcome, v]) => ({
          learning_outcome,
          correct: v.correct,
          question_id: v.question_id,
        })),
      });
      await refreshLearnerMistakesDeck("pfq", userId);
    }

    return { ok: true, results };
  } catch (err) {
    console.error("[pfq] submit", err);
    return { ok: false, error: "Couldn’t submit the mock." };
  }
}

/** Mint a guest token for the browser (no PII). */
export async function mintPfqGuestToken(): Promise<string> {
  const id = randomUUID();
  const hash = createHash("sha256").update(id).digest("hex").slice(0, 32);
  return `pfq_${hash}`;
}
