/**
 * Loads the next due miss and mastery bands for Sly pacing (LIC-248).
 * Reads only. Clearing a deck item stays in the Mistakes deck retry.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { MasteryBand } from "@/lib/sly/mastery";
import {
  deckRetryOffer,
  pickPacingLo,
  recallRetryOffer,
  slyPacingMode,
  type PacingBandRow,
} from "@/lib/sly/retry-pacing";
import { daysUntilExamDate } from "@/lib/v4/flags";
import { v4LoHref } from "@/lib/v4/lo-href";
import { listDueDeckRows } from "@/lib/v4/mistakes-deck-sync";
import {
  V4_RETRY_MINUTES,
  type SlyPlanCourse,
  type SlyPlanItem,
} from "@/lib/v4/sly-plan";

export type RetryRecall = {
  activityType: string;
  item: string | null;
  chosen: string | null;
  at: Date;
  loNumber: number | null;
};

export type RetrySignals = {
  daysUntilExam: number | null;
  bands: PacingBandRow[];
  deckMissedAt: Date | null;
  recall: RetryRecall | null;
};

const BANDS = new Set<MasteryBand>([
  "not_started",
  "weak",
  "shaky",
  "strong",
]);

function asDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== "string" || value.length === 0) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function asBand(value: unknown): MasteryBand | null {
  if (typeof value !== "string") return null;
  return BANDS.has(value as MasteryBand) ? (value as MasteryBand) : null;
}

async function readBands(
  supabase: SupabaseClient,
  userId: string,
  courseId: string,
): Promise<PacingBandRow[]> {
  const { data, error } = await supabase
    .from("learner_lo_mastery")
    .select("lo_number, band")
    .eq("user_id", userId)
    .eq("course_id", courseId);
  if (error) {
    console.error("sly pacing bands:", error.message);
    return [];
  }
  const rows: PacingBandRow[] = [];
  for (const raw of data ?? []) {
    const loNumber = raw.lo_number as unknown;
    const band = asBand(raw.band);
    if (typeof loNumber !== "number" || band == null) continue;
    rows.push({ loNumber, band });
  }
  return rows;
}

async function readRecall(
  supabase: SupabaseClient,
  userId: string,
  course: SlyPlanCourse,
  courseId: string,
  now: Date,
): Promise<RetryRecall | null> {
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("activity_wrong_turns")
    .select("activity_type, item, chosen, created_at, attempt_id")
    .eq("user_id", userId)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.error("sly recall misses:", error.message);
    return null;
  }
  const turns = data ?? [];
  if (turns.length === 0) return null;
  const attemptIds = [
    ...new Set(
      turns
        .map((row) => row.attempt_id as unknown)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ];
  if (attemptIds.length === 0) return null;
  const { data: attempts, error: attemptError } = await supabase
    .from("activity_attempts")
    .select("id, lo_number, course_id")
    .in("id", attemptIds);
  if (attemptError) {
    console.error("sly recall attempts:", attemptError.message);
    return null;
  }
  const byId = new Map<
    string,
    { courseId: string | null; loNumber: number | null }
  >();
  for (const row of attempts ?? []) {
    const id = row.id as unknown;
    if (typeof id !== "string") continue;
    const courseValue = row.course_id as unknown;
    const loValue = row.lo_number as unknown;
    byId.set(id, {
      courseId: typeof courseValue === "string" ? courseValue : null,
      loNumber: typeof loValue === "number" ? loValue : null,
    });
  }
  for (const turn of turns) {
    const attemptId = turn.attempt_id as unknown;
    if (typeof attemptId !== "string") continue;
    const attempt = byId.get(attemptId);
    if (!attempt) continue;
    if (attempt.courseId && attempt.courseId !== courseId) continue;
    if (!attempt.courseId && course !== "pmq") continue;
    const at = asDate(turn.created_at);
    if (!at) continue;
    const activityType = turn.activity_type as unknown;
    return {
      activityType: typeof activityType === "string" ? activityType : "",
      item: typeof turn.item === "string" ? turn.item : null,
      chosen: typeof turn.chosen === "string" ? turn.chosen : null,
      at,
      loNumber: attempt.loNumber,
    };
  }
  return null;
}

export async function readRetrySignals(input: {
  supabase: SupabaseClient;
  userId: string;
  course: SlyPlanCourse;
  courseId: string;
  now: Date;
  /** Pass the profile date when the caller already has it. */
  examDate?: string | null;
}): Promise<RetrySignals> {
  const empty: RetrySignals = {
    daysUntilExam: daysUntilExamDate(input.examDate, input.now),
    bands: [],
    deckMissedAt: null,
    recall: null,
  };
  try {
    const examDays =
      input.examDate !== undefined
        ? daysUntilExamDate(input.examDate, input.now)
        : await readExamDays(input.supabase, input.userId, input.now);
    const [bands, due, recall] = await Promise.all([
      readBands(input.supabase, input.userId, input.courseId),
      listDueDeckRows(
        input.supabase,
        input.userId,
        input.course,
        input.now,
      ),
      readRecall(
        input.supabase,
        input.userId,
        input.course,
        input.courseId,
        input.now,
      ),
    ]);
    const first = due[0] as { last_missed_at?: unknown } | undefined;
    return {
      daysUntilExam: examDays,
      bands,
      deckMissedAt: first ? asDate(first.last_missed_at) : null,
      recall,
    };
  } catch (err) {
    console.error("sly retry signals:", err);
    return empty;
  }
}

async function readExamDays(
  supabase: SupabaseClient,
  userId: string,
  now: Date,
): Promise<number | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("target_exam_date")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("sly pacing exam date:", error.message);
    return null;
  }
  const raw = data?.target_exam_date as unknown;
  const examDate = typeof raw === "string" ? raw : null;
  return daysUntilExamDate(examDate, now);
}

/** Deck miss first, then a recall miss from the last 7 days. */
export function leadOfferFromSignals(
  course: SlyPlanCourse,
  signals: RetrySignals,
  now: Date,
): SlyPlanItem | null {
  if (signals.deckMissedAt) {
    return {
      rule: "retries_due",
      title: deckRetryOffer(signals.deckMissedAt, now),
      minutes: V4_RETRY_MINUTES,
      href: "/dashboard/practice",
      loNumber: null,
    };
  }
  if (!signals.recall) return null;
  const lo = signals.recall.loNumber;
  return {
    rule: "retries_due",
    title: recallRetryOffer(signals.recall, now),
    minutes: V4_RETRY_MINUTES,
    href:
      lo != null && lo >= 1 ? v4LoHref(course, lo, 1) : "/dashboard/practice",
    // Null so exam week still counts this as a retry, not a new LO.
    loNumber: null,
  };
}

export function pacingLoFromSignals(
  signals: RetrySignals,
  planOrder: number[],
  sealedLoNumbers: number[],
): number | undefined {
  const mode = slyPacingMode(signals.daysUntilExam);
  if (mode === "exam_week" || signals.bands.length === 0) return undefined;
  const lo = pickPacingLo({
    mode,
    planOrder,
    sealed: new Set(sealedLoNumbers),
    bands: signals.bands,
  });
  return lo ?? undefined;
}
