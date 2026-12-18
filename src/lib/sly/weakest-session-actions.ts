"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { loadLicLo } from "@/lib/sly/load-lic-lo";
import { getPfqLesson } from "@/lib/pfq/content";
import { PFQ_COURSE_ID, PFQ_SLUG } from "@/lib/pfq/constants";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { getPmqTier, getSlyEntitlement } from "@/lib/pmq/queries";
import { isPracticeQuizContext, parseQuizSetNumber } from "@/lib/pmq/quiz-sets";
import { canAccessQuizSet, canAccessSlyFromFeature } from "@/lib/pmq/tiers";
import type { MasteryBand } from "@/lib/sly/mastery";
import { runMasteryJob } from "@/lib/sly/mastery-job";
import {
  WEAKEST_SESSION_KIND,
  anySessionMiss,
  bandLabel,
  buildSessionPlan,
  comebackLine,
  freshCheckCounts,
  practiceTitle,
  orderWeakLos,
  priorMissCount,
  retryQueue,
  sessionFeedback,
  sessionPosition,
  type SessionAnswer,
  type SessionFeedback,
  type SessionMisconception,
  type SessionPlanIds,
  type SessionStep,
  type WeakestLoRow,
  type WeakestSessionView,
} from "@/lib/sly/weakest-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { v4LoHref } from "@/lib/v4/lo-href";
import { loadPfqFreeSampleIdSet } from "@/lib/v4/load-pocket";
import {
  scheduleAfterCorrect,
  scheduleAfterMiss,
  type DeckSchedule,
} from "@/lib/v4/mistakes-deck";
import {
  gradePocketChoice,
  normalizePocketOptions,
  pfqPocketQuestionAllowed,
  pocketOptionEntries,
} from "@/lib/v4/pocket-practice";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";

type Db = SupabaseClient;
type CourseKind = "pmq" | "pfq";
type Tier = "starter" | "pro" | "ai_pro";

type Gate =
  | { ok: false; error: string }
  | { ok: true; userId: string; supabase: Db; feature: string; course: CourseKind; courseId: string; tier: Tier };

type StoredPlan = SessionPlanIds & { begun: boolean; hold: boolean };

type SessionRow = {
  id: string;
  user_id: string;
  course_id: string;
  lo_number: number;
  status: string;
  score_before: number | null;
  score_after: number | null;
  band_before: string | null;
  band_after: string | null;
  started_at: string;
  plan: unknown;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asBand(value: unknown): MasteryBand {
  if (
    value === "weak" ||
    value === "shaky" ||
    value === "strong" ||
    value === "not_started"
  ) {
    return value;
  }
  return "not_started";
}

function asScore(value: unknown): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100) return 0;
  return n;
}

function courseKindOf(slug: string | null): CourseKind {
  return slug === PFQ_SLUG ? "pfq" : "pmq";
}

function courseIdOf(course: CourseKind): string {
  return course === "pfq" ? PFQ_COURSE_ID : PMQ_COURSE_ID;
}

function topicName(course: CourseKind, loNumber: number): string {
  if (course === "pfq") {
    return getPfqLesson(loNumber)?.title?.trim() || `Objective ${loNumber}`;
  }
  return loadLicLo(loNumber)?.title?.trim() || `LO ${loNumber}`;
}

function topicLabel(course: CourseKind, loNumber: number): string {
  return practiceTitle(topicName(course, loNumber));
}

function answerCounts(answers: SessionAnswer[]): {
  rightCount: number;
  askedCount: number;
  deckAdded: number;
} {
  const missed = new Set(
    answers.filter((answer) => !answer.correct).map((answer) => answer.questionId),
  );
  return {
    rightCount: answers.filter((answer) => answer.correct).length,
    askedCount: answers.length,
    deckAdded: missed.size,
  };
}

function correctOptionValue(card: PrivateCard): string | null {
  const expected = card.expected.trim();
  if (!expected) return null;
  const byValue = card.options.find(
    (option) => option.value === expected || option.label === expected,
  );
  if (byValue) return byValue.value;
  const letter = expected.match(/^[A-D]$/i)?.[0]?.toUpperCase();
  if (!letter) return null;
  const index = letter.charCodeAt(0) - 65;
  return card.options[index]?.value ?? null;
}

function misconceptionFor(
  course: CourseKind,
  loNumber: number,
): SessionMisconception | null {
  if (course === "pfq") {
    const item = getPfqLesson(loNumber)?.misconceptions[0];
    const myth = item?.wrong?.trim() ?? "";
    const reality = item?.right?.trim() ?? "";
    if (!myth || !reality) return null;
    return { myth, reality };
  }
  const item = loadLicLo(loNumber)?.misconceptions[0];
  const myth = item?.myth?.trim() ?? "";
  const reality = item?.reality?.trim() ?? "";
  if (!myth || !reality) return null;
  return { myth, reality };
}

function parsePlan(value: unknown): StoredPlan | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.warmupIds) || !Array.isArray(record.freshIds)) {
    return null;
  }
  const warmupIds = record.warmupIds.filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
  const freshIds = record.freshIds.filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
  return {
    warmupIds,
    freshIds,
    begun: record.begun === true,
    hold: record.hold === true,
  };
}

function endsAt(startedAt: string): string {
  const then = Date.parse(startedAt);
  return Number.isFinite(then) ? new Date(then).toISOString() : new Date().toISOString();
}

function serviceDb(): Db | null {
  try {
    return createServiceClient();
  } catch {
    return null;
  }
}

async function gate(): Promise<Gate> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };
  const flags = await resolveV4Flags();
  if (!flags.v4App || !flags.v4Sly) {
    return { ok: false, error: "Sly sessions are not on for this account." };
  }
  const supabase = await createClient();
  const [pmqEnt, pfqEnt, shell] = await Promise.all([
    getSlyEntitlement(supabase, user.id, PMQ_COURSE_ID),
    getSlyEntitlement(supabase, user.id, PFQ_COURSE_ID),
    loadV4ShellData(supabase, user),
  ]);
  const feature = pmqEnt?.feature ?? pfqEnt?.feature ?? null;
  if (!feature || !canAccessSlyFromFeature(feature)) {
    return { ok: false, error: "Practice is part of AI Pro." };
  }
  const course = courseKindOf(shell.activeSlug);
  const tier =
    course === "pfq"
      ? await getPfqTier(supabase, user.id)
      : await getPmqTier(supabase, user.id);
  return {
    ok: true,
    userId: user.id,
    supabase,
    feature,
    course,
    courseId: courseIdOf(course),
    tier,
  };
}

export async function offerWeakestSession(): Promise<boolean> {
  const opened = await gate();
  return opened.ok;
}

async function refreshMastery(opened: Extract<Gate, { ok: true }>): Promise<void> {
  await runMasteryJob({
    supabase: opened.supabase,
    userId: opened.userId,
    feature: opened.feature,
    v4Sly: true,
    admin: serviceDb(),
  });
}

async function chunked<T>(
  ids: string[],
  fetchChunk: (chunk: string[]) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await fetchChunk(ids.slice(i, i + 100));
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
  }
  return rows;
}

async function loadPmqPool(supabase: Db, loNumber: number, tier: Tier): Promise<string[]> {
  const { data: sections, error: sectionError } = await supabase
    .from("sections")
    .select("id")
    .eq("course_id", PMQ_COURSE_ID)
    .eq("order_index", loNumber);
  if (sectionError) throw new Error(sectionError.message);
  const sectionIds = (sections ?? []).map((row) => String(row.id));
  const select = "id, options, context, question_type";
  const rows: Record<string, unknown>[] = [];
  if (sectionIds.length > 0) {
    const { data, error } = await supabase
      .from("questions")
      .select(select)
      .eq("course_id", PMQ_COURSE_ID)
      .eq("question_type", "multiple_choice")
      .in("section_id", sectionIds);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as Record<string, unknown>[]));
  }
  const { data: labelled, error: labelError } = await supabase
    .from("questions")
    .select(select)
    .eq("course_id", PMQ_COURSE_ID)
    .eq("question_type", "multiple_choice")
    .eq("learning_objective", `LO${loNumber}`);
  if (labelError) throw new Error(labelError.message);
  rows.push(...((labelled ?? []) as Record<string, unknown>[]));

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const id = String(row.id ?? "");
    if (!id || seen.has(id)) continue;
    if (!normalizePocketOptions(row.options)) continue;
    const context = String(row.context ?? "");
    if (!isPracticeQuizContext(context)) continue;
    const setNumber = parseQuizSetNumber(context);
    if (setNumber == null || !canAccessQuizSet(tier, setNumber)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

async function loadPfqPool(loNumber: number, tier: Tier): Promise<string[]> {
  const admin = serviceDb();
  if (!admin) return [];
  const { data, error } = await admin
    .from("pfq_questions")
    .select("id, options, type, active, mock_set")
    .eq("objective", loNumber)
    .eq("active", true)
    .eq("type", "single")
    .is("mock_set", null);
  if (error) throw new Error(error.message);
  const free = tier === "starter" ? await loadPfqFreeSampleIdSet() : null;
  const ids: string[] = [];
  for (const row of data ?? []) {
    const id = String(row.id ?? "");
    if (!id || !normalizePocketOptions(row.options)) continue;
    if (
      !pfqPocketQuestionAllowed({
        tier,
        inDeck: false,
        active: row.active !== false,
        type: String(row.type ?? ""),
        mockSet: row.mock_set == null ? null : Number(row.mock_set),
        inFreeSample: free?.has(id) ?? false,
      })
    ) {
      continue;
    }
    ids.push(id);
  }
  return ids;
}

async function loadHistory(
  supabase: Db,
  userId: string,
  course: CourseKind,
  loNumber: number,
  pool: string[],
): Promise<{ missedIds: string[]; seenIds: string[] }> {
  const missed = new Set<string>();
  const seen = new Set<string>();
  if (pool.length === 0) return { missedIds: [], seenIds: [] };

  if (course === "pmq") {
    const attempts = await chunked<{
      question_id: string;
      is_correct: boolean | null;
    }>(pool, (chunk) =>
      supabase
        .from("attempts")
        .select("question_id, is_correct")
        .eq("user_id", userId)
        .in("question_id", chunk),
    );
    for (const row of attempts) {
      const id = String(row.question_id ?? "");
      if (!id) continue;
      seen.add(id);
      if (row.is_correct === false) missed.add(id);
    }
  } else {
    const admin = serviceDb();
    if (admin) {
      const { data: sessions, error } = await admin
        .from("pfq_practice_sessions")
        .select("id")
        .eq("user_id", userId)
        .eq("objective", loNumber);
      if (error) throw new Error(error.message);
      const sessionIds = (sessions ?? []).map((row) => String(row.id));
      if (sessionIds.length > 0) {
        const answers = await chunked<{
          question_id: string;
          correct: boolean | null;
        }>(sessionIds, (chunk) =>
          admin
            .from("pfq_practice_answers")
            .select("question_id, correct")
            .in("session_id", chunk),
        );
        for (const row of answers) {
          const id = String(row.question_id ?? "");
          if (!id || !pool.includes(id)) continue;
          seen.add(id);
          if (row.correct === false) missed.add(id);
        }
      }
    }
  }

  const deck = await chunked<{
    question_id: string;
    cleared_at: string | null;
  }>(pool, (chunk) =>
    supabase
      .from("mistakes_deck")
      .select("question_id, cleared_at")
      .eq("user_id", userId)
      .eq("course", course)
      .in("question_id", chunk),
  );
  for (const row of deck) {
    const id = String(row.question_id ?? "");
    if (!id) continue;
    seen.add(id);
    if (!row.cleared_at) missed.add(id);
  }
  return { missedIds: [...missed], seenIds: [...seen] };
}

async function chooseLo(
  opened: Extract<Gate, { ok: true }>,
): Promise<{ lo: WeakestLoRow; plan: SessionPlanIds } | null> {
  const { data, error } = await opened.supabase
    .from("learner_lo_mastery")
    .select("lo_number, score, band, item_count")
    .eq("user_id", opened.userId)
    .eq("course_id", opened.courseId);
  if (error) throw new Error(error.message);
  const rows: WeakestLoRow[] = [];
  for (const row of data ?? []) {
    const loNumber = Number(row.lo_number);
    if (!Number.isInteger(loNumber) || loNumber < 1) continue;
    rows.push({
      loNumber,
      score: asScore(row.score),
      band: asBand(row.band),
      itemCount: Number(row.item_count) || 0,
    });
  }
  const candidates = orderWeakLos(rows);
  if (candidates.length === 0) {
    candidates.push({
      loNumber: 1,
      score: 0,
      band: "not_started",
      itemCount: 0,
    });
  }
  for (const lo of candidates) {
    const pool =
      opened.course === "pfq"
        ? await loadPfqPool(lo.loNumber, opened.tier)
        : await loadPmqPool(opened.supabase, lo.loNumber, opened.tier);
    if (pool.length === 0) continue;
    const history = await loadHistory(
      opened.supabase,
      opened.userId,
      opened.course,
      lo.loNumber,
      pool,
    );
    const plan = buildSessionPlan({
      questionIds: pool,
      missedIds: history.missedIds,
      seenIds: history.seenIds,
    });
    if (plan.warmupIds.length + plan.freshIds.length === 0) continue;
    return { lo, plan };
  }
  return null;
}

async function loadAnswers(supabase: Db, sessionId: string): Promise<SessionAnswer[]> {
  const { data, error } = await supabase
    .from("sly_session_answers")
    .select("question_id, step, correct, created_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  const answers: SessionAnswer[] = [];
  for (const row of data ?? []) {
    const step = row.step;
    if (step !== "warmup" && step !== "retry" && step !== "fresh") continue;
    if (row.correct !== true && row.correct !== false) continue;
    answers.push({
      questionId: String(row.question_id),
      step,
      correct: row.correct,
    });
  }
  return answers;
}

async function loadSession(
  supabase: Db,
  userId: string,
  sessionId: string,
): Promise<SessionRow | null> {
  if (!UUID.test(sessionId)) return null;
  const { data, error } = await supabase
    .from("sly_sessions")
    .select(
      "id, user_id, course_id, lo_number, status, score_before, score_after, band_before, band_after, started_at, plan, kind",
    )
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  if (data.kind !== WEAKEST_SESSION_KIND) return null;
  return data as SessionRow;
}

async function savePlan(
  supabase: Db,
  sessionId: string,
  plan: StoredPlan,
): Promise<void> {
  const { error } = await supabase
    .from("sly_sessions")
    .update({ plan })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
}

type PrivateCard = {
  prompt: string;
  rawOptions: string[] | Record<string, string>;
  options: { value: string; label: string }[];
  explanation: string;
  expected: string;
};

async function loadPrivateCard(
  course: CourseKind,
  supabase: Db,
  questionId: string,
): Promise<PrivateCard | null> {
  if (course === "pmq") {
    const { data, error } = await supabase
      .from("questions")
      .select("prompt, options, explanation, correct_answer, question_type")
      .eq("id", questionId)
      .maybeSingle();
    if (error || !data || data.question_type !== "multiple_choice") return null;
    const rawOptions = normalizePocketOptions(data.options);
    const prompt = String(data.prompt ?? "").trim();
    if (!rawOptions || !prompt) return null;
    return {
      prompt,
      rawOptions,
      options: pocketOptionEntries(rawOptions),
      explanation: typeof data.explanation === "string" ? data.explanation : "",
      expected: String(data.correct_answer ?? ""),
    };
  }
  const admin = serviceDb();
  if (!admin) return null;
  const { data, error } = await admin
    .from("pfq_questions")
    .select("stem, options, explanation, answer, type, active")
    .eq("id", questionId)
    .maybeSingle();
  if (error || !data || data.type !== "single" || data.active === false) return null;
  const rawOptions = normalizePocketOptions(data.options);
  const prompt = String(data.stem ?? "").trim();
  if (!rawOptions || !prompt) return null;
  return {
    prompt,
    rawOptions,
    options: pocketOptionEntries(rawOptions),
    explanation: typeof data.explanation === "string" ? data.explanation : "",
    expected: String(data.answer ?? ""),
  };
}

async function markChoice(
  course: CourseKind,
  supabase: Db,
  questionId: string,
  submitted: string,
): Promise<{ correct: boolean; explanation: string; card: PrivateCard } | null> {
  const card = await loadPrivateCard(course, supabase, questionId);
  if (!card) return null;
  return {
    correct: gradePocketChoice({
      expected: card.expected,
      submitted,
      options: card.rawOptions,
    }),
    explanation: card.explanation,
    card,
  };
}

async function recordDeck(
  supabase: Db,
  userId: string,
  course: CourseKind,
  questionId: string,
  correct: boolean,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("mistakes_deck")
    .select("last_missed_at, next_due_at, correct_streak, cleared_at")
    .eq("user_id", userId)
    .eq("course", course)
    .eq("question_id", questionId)
    .maybeSingle();
  if (error) {
    console.error("sly session deck load:", error.message);
    return false;
  }
  const now = new Date();
  let existing: (DeckSchedule & { clearedAt: Date | null }) | null = null;
  if (data) {
    const lastMissedAt = new Date(String(data.last_missed_at));
    const nextDueAt = new Date(String(data.next_due_at));
    if (
      Number.isNaN(lastMissedAt.getTime()) ||
      Number.isNaN(nextDueAt.getTime())
    ) {
      return false;
    }
    existing = {
      lastMissedAt,
      nextDueAt,
      correctStreak: Number(data.correct_streak) || 0,
      clearedAt: data.cleared_at ? new Date(String(data.cleared_at)) : null,
    };
  }
  if (!existing && correct) return true;
  if (existing?.clearedAt && correct) return true;
  const next = existing
    ? correct
      ? scheduleAfterCorrect(existing, now)
      : scheduleAfterMiss(now)
    : scheduleAfterMiss(now);
  const fields = {
    last_missed_at: next.lastMissedAt.toISOString(),
    next_due_at: next.nextDueAt.toISOString(),
    correct_streak: next.correctStreak,
    cleared_at: next.clearedAt ? next.clearedAt.toISOString() : null,
    updated_at: now.toISOString(),
  };
  if (!existing) {
    const inserted = await supabase.from("mistakes_deck").insert({
      user_id: userId,
      course,
      question_id: questionId,
      first_missed_at: now.toISOString(),
      ...fields,
    });
    if (inserted.error) {
      console.error("sly session deck insert:", inserted.error.message);
      return false;
    }
    return true;
  }
  const updated = await supabase
    .from("mistakes_deck")
    .update(fields)
    .eq("user_id", userId)
    .eq("course", course)
    .eq("question_id", questionId);
  if (updated.error) {
    console.error("sly session deck update:", updated.error.message);
    return false;
  }
  return true;
}

function courseFromId(courseId: string): CourseKind {
  return courseId === PFQ_COURSE_ID ? "pfq" : "pmq";
}

function sessionFacts(session: SessionRow) {
  return {
    course: courseFromId(session.course_id),
    loNumber: session.lo_number,
    bandKey: asBand(session.band_before),
    startedAt: session.started_at,
  };
}

async function summaryView(
  opened: Extract<Gate, { ok: true }>,
  session: SessionRow,
  status: "completed" | "left_early",
  timedOut: boolean,
  answers: SessionAnswer[],
): Promise<WeakestSessionView> {
  const course = courseFromId(session.course_id);
  const loNumber = session.lo_number;
  await refreshMastery(opened);
  const { data } = await opened.supabase
    .from("learner_lo_mastery")
    .select("score, band")
    .eq("user_id", opened.userId)
    .eq("course_id", session.course_id)
    .eq("lo_number", loNumber)
    .maybeSingle();
  const scoreBefore = asScore(session.score_before);
  const bandBefore = bandLabel(asBand(session.band_before));
  const scoreAfter = data ? asScore(data.score) : scoreBefore;
  const bandAfter = data ? asBand(data.band) : asBand(session.band_before);
  const fresh = freshCheckCounts(answers);
  const counts = answerCounts(answers);
  const { error } = await opened.supabase
    .from("sly_sessions")
    .update({
      status,
      score_after: scoreAfter,
      band_after: bandAfter,
      ended_at: new Date().toISOString(),
    })
    .eq("id", session.id)
    .eq("user_id", opened.userId);
  if (error) throw new Error(error.message);
  return {
    ok: true,
    sessionId: session.id,
    step: "summary",
    loLabel: topicLabel(course, loNumber),
    scoreBefore,
    scoreAfter,
    bandBefore,
    bandAfter: bandLabel(bandAfter),
    comeback: comebackLine(anySessionMiss(answers), bandAfter),
    loHref: v4LoHref(course, loNumber, 0),
    status,
    timedOut: false,
    checkCorrect: fresh.correct,
    checkTotal: fresh.total,
    rightCount: counts.rightCount,
    askedCount: counts.askedCount,
    deckAdded: counts.deckAdded,
    creditsUsed: 0,
    ...sessionFacts(session),
  };
}

async function present(
  opened: Extract<Gate, { ok: true }>,
  session: SessionRow,
): Promise<WeakestSessionView> {
  if (session.status === "completed" || session.status === "left_early") {
    const course = courseFromId(session.course_id);
    const answers = await loadAnswers(opened.supabase, session.id);
    const fresh = freshCheckCounts(answers);
    const counts = answerCounts(answers);
    return {
      ok: true,
      sessionId: session.id,
      step: "summary",
      loLabel: topicLabel(course, session.lo_number),
      scoreBefore: asScore(session.score_before),
      scoreAfter: asScore(session.score_after ?? session.score_before),
      bandBefore: bandLabel(asBand(session.band_before)),
      bandAfter: bandLabel(asBand(session.band_after ?? session.band_before)),
      comeback: comebackLine(
        anySessionMiss(answers),
        asBand(session.band_after ?? session.band_before),
      ),
      loHref: v4LoHref(course, session.lo_number, 0),
      status: session.status,
      timedOut: false,
      checkCorrect: fresh.correct,
      checkTotal: fresh.total,
      rightCount: counts.rightCount,
      askedCount: counts.askedCount,
      deckAdded: counts.deckAdded,
      creditsUsed: 0,
      ...sessionFacts(session),
    };
  }

  const plan = parsePlan(session.plan);
  if (!plan) return { ok: false, error: "This session could not be opened." };
  if (!plan.begun && session.status === "open") {
    plan.begun = true;
    plan.hold = false;
    await savePlan(opened.supabase, session.id, plan);
    session.plan = plan;
  }
  const answers = await loadAnswers(opened.supabase, session.id);
  const phase = sessionPosition({
    begun: true,
    hold: plan.hold,
    warmupIds: plan.warmupIds,
    freshIds: plan.freshIds,
    answers,
    elapsedMs: 0,
  });
  if (phase.kind === "summary") {
    return summaryView(opened, session, "completed", false, answers);
  }
  if (phase.kind === "plan") {
    return { ok: false, error: "This session could not be opened." };
  }

  const course = courseFromId(session.course_id);
  const questionId = phase.questionId;
  const step: SessionStep = phase.step;
  const card = await loadPrivateCard(course, opened.supabase, questionId);
  if (!card) return { ok: false, error: "That question is not available." };

  let feedback: SessionFeedback | null = null;
  let index = 0;
  let total = 1;
  if (phase.kind === "question") {
    index = phase.index;
    total = phase.total;
  } else {
    const match = [...answers]
      .map((answer, answerIndex) => ({ answer, answerIndex }))
      .reverse()
      .find((item) => item.answer.questionId === questionId && item.answer.step === step);
    const prior = match
      ? priorMissCount(answers.slice(0, match.answerIndex), questionId)
      : 0;
    const answer = match?.answer;
    if (answer) {
      feedback = sessionFeedback({
        correct: answer.correct,
        step,
        priorMisses: prior,
        explanation: card.explanation,
        misconception: misconceptionFor(course, session.lo_number),
        loHref: v4LoHref(course, session.lo_number, 0),
        loLabel: topicLabel(course, session.lo_number),
      });
    }
    const warmupCount = plan.warmupIds.length;
    const retryCount = answers.filter(
      (item) => item.step === "warmup" && !item.correct,
    ).length;
    if (step === "warmup") {
      index = Math.max(0, answers.filter((item) => item.step === "warmup").length - 1);
      total = warmupCount;
    } else if (step === "retry") {
      index = Math.max(0, answers.filter((item) => item.step === "retry").length - 1);
      total = retryCount;
    } else {
      index = Math.max(0, answers.filter((item) => item.step === "fresh").length - 1);
      total = plan.freshIds.length;
    }
  }
  const retries = retryQueue(plan.warmupIds, answers);
  const planned = plan.warmupIds.length + retries.length + plan.freshIds.length;
  const shown = feedback ? answers.length : answers.length + 1;
  index = Math.max(0, shown - 1);
  total = Math.max(planned, shown, 1);

  return {
    ok: true,
    sessionId: session.id,
    step,
    index,
    total: Math.max(total, 1),
    questionId,
    prompt: card.prompt,
    options: card.options,
    hint: null,
    endsAt: endsAt(session.started_at),
    practiceTitle: topicLabel(course, session.lo_number),
    correctValue: feedback ? correctOptionValue(card) : null,
    feedback,
    ...sessionFacts(session),
  };
}

async function latestOpen(
  supabase: Db,
  userId: string,
): Promise<SessionRow | null> {
  const { data, error } = await supabase
    .from("sly_sessions")
    .select(
      "id, user_id, course_id, lo_number, status, score_before, score_after, band_before, band_after, started_at, plan, kind",
    )
    .eq("user_id", userId)
    .eq("kind", WEAKEST_SESSION_KIND)
    .eq("status", "open")
    .order("started_at", { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  return row ? (row as SessionRow) : null;
}

export async function loadOrStartWeakestSession(): Promise<WeakestSessionView> {
  const opened = await gate();
  if (!opened.ok) return opened;
  try {
    const existing = await latestOpen(opened.supabase, opened.userId);
    if (existing) return present(opened, existing);
    await refreshMastery(opened);
    const chosen = await chooseLo(opened);
    if (!chosen) {
      return { ok: false, error: "No questions are available for a weak topic yet." };
    }
    const plan: StoredPlan = {
      warmupIds: chosen.plan.warmupIds,
      freshIds: chosen.plan.freshIds,
      begun: false,
      hold: false,
    };
    const { data, error } = await opened.supabase
      .from("sly_sessions")
      .insert({
        user_id: opened.userId,
        course_id: opened.courseId,
        lo_number: chosen.lo.loNumber,
        kind: WEAKEST_SESSION_KIND,
        status: "open",
        score_before: chosen.lo.score,
        band_before: chosen.lo.band,
        plan,
      })
      .select(
        "id, user_id, course_id, lo_number, status, score_before, score_after, band_before, band_after, started_at, plan, kind",
      )
      .single();
    if (error || !data) {
      return { ok: false, error: "Could not start the session." };
    }
    return present(opened, data as SessionRow);
  } catch (err) {
    console.error("sly weakest session:", err);
    return { ok: false, error: "Could not start the session." };
  }
}

async function withOpen(
  sessionId: string,
  run: (
    opened: Extract<Gate, { ok: true }>,
    session: SessionRow,
  ) => Promise<WeakestSessionView>,
): Promise<WeakestSessionView> {
  const opened = await gate();
  if (!opened.ok) return opened;
  try {
    const session = await loadSession(opened.supabase, opened.userId, sessionId);
    if (!session) return { ok: false, error: "This session could not be opened." };
    return run(opened, session);
  } catch (err) {
    console.error("sly weakest session:", err);
    return { ok: false, error: "Could not update the session." };
  }
}

export async function beginWeakestSession(
  sessionId: string,
): Promise<WeakestSessionView> {
  return withOpen(sessionId, async (opened, session) => {
    if (session.status !== "open") return present(opened, session);
    const plan = parsePlan(session.plan);
    if (!plan) return { ok: false, error: "This session could not be opened." };
    if (!plan.begun) {
      plan.begun = true;
      plan.hold = false;
      await savePlan(opened.supabase, session.id, plan);
      session.plan = plan;
    }
    return present(opened, session);
  });
}

export async function answerWeakestSession(input: {
  sessionId: string;
  questionId: string;
  choice: string;
}): Promise<WeakestSessionView> {
  const sessionId = String(input?.sessionId ?? "");
  const questionId = String(input?.questionId ?? "").trim();
  const choice = String(input?.choice ?? "").trim();
  if (!questionId || questionId.length > 200 || !choice || choice.length > 8) {
    return { ok: false, error: "That question is not available." };
  }
  return withOpen(sessionId, async (opened, session) => {
    if (session.status !== "open") return present(opened, session);
    const plan = parsePlan(session.plan);
    if (!plan?.begun) return present(opened, session);
    const answers = await loadAnswers(opened.supabase, session.id);
    const phase = sessionPosition({
      begun: true,
      hold: false,
      warmupIds: plan.warmupIds,
      freshIds: plan.freshIds,
      answers,
      elapsedMs: 0,
    });
    if (phase.kind === "summary") return present(opened, session);
    if (phase.kind !== "question" || phase.questionId !== questionId) {
      return present(opened, session);
    }
    const course = courseFromId(session.course_id);
    const marked = await markChoice(course, opened.supabase, questionId, choice);
    if (!marked) return { ok: false, error: "That question is not available." };
    if (!marked.correct) {
      const saved = await recordDeck(
        opened.supabase,
        opened.userId,
        course,
        questionId,
        false,
      );
      if (!saved) return { ok: false, error: "Could not save this miss." };
    }
    const inserted = await opened.supabase.from("sly_session_answers").insert({
      session_id: session.id,
      user_id: opened.userId,
      course_id: session.course_id,
      lo_number: session.lo_number,
      question_id: questionId,
      step: phase.step,
      correct: marked.correct,
    });
    if (inserted.error && inserted.error.code !== "23505") {
      console.error("sly session answer:", inserted.error.message);
      return { ok: false, error: "Could not save this answer." };
    }
    if (marked.correct) {
      await recordDeck(
        opened.supabase,
        opened.userId,
        course,
        questionId,
        true,
      );
    }
    plan.hold = true;
    await savePlan(opened.supabase, session.id, plan);
    session.plan = plan;
    return present(opened, session);
  });
}

export async function continueWeakestSession(
  sessionId: string,
): Promise<WeakestSessionView> {
  return withOpen(sessionId, async (opened, session) => {
    if (session.status !== "open") return present(opened, session);
    const plan = parsePlan(session.plan);
    if (!plan) return { ok: false, error: "This session could not be opened." };
    plan.hold = false;
    await savePlan(opened.supabase, session.id, plan);
    session.plan = plan;
    return present(opened, session);
  });
}

export async function leaveWeakestSession(
  sessionId: string,
): Promise<WeakestSessionView> {
  return withOpen(sessionId, async (opened, session) => {
    if (session.status !== "open") return present(opened, session);
    const answers = await loadAnswers(opened.supabase, session.id);
    return summaryView(opened, session, "left_early", false, answers);
  });
}
